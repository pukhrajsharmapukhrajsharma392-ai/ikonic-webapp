import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { decryptField, encryptField, maskSensitiveValue } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { buildCanonicalWatchUrl, extractYoutubeVideoId } from '@/lib/youtube';

const createLessonSchema = z.object({
  type: z.enum(['module', 'lesson']),
  courseId: z.string().min(1).optional(),
  moduleId: z.string().min(1).optional(),
  title: z.string().min(2).max(140),
  description: z.string().max(400).optional(),
  durationLabel: z.string().max(40).optional(),
  youtubeUrl: z.string().optional(),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }
  if (session.user.role !== 'ADMIN') {
    return { error: NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 }) };
  }
  return { session };
}

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'admin-courses-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const courses = await prisma.course.findMany({
    orderBy: { sortOrder: 'asc' },
    include: {
      modules: {
        orderBy: { sortOrder: 'asc' },
        include: {
          lessons: {
            orderBy: { sortOrder: 'asc' },
            include: {
              videoLink: true,
            },
          },
        },
      },
      _count: { select: { enrollments: true } },
    },
  });

  const hydratedCourses = courses.map((course) => ({
    ...course,
    modules: course.modules.map((mod) => ({
      ...mod,
      lessons: mod.lessons.map((lesson) => ({
        ...lesson,
        videoLink: lesson.videoLink
          ? {
              id: lesson.videoLink.id,
              youtubeVideoId: lesson.videoLink.youtubeVideoId,
              unlistedUrl: decryptField(lesson.videoLink.unlistedUrlEncrypted),
              visibility: lesson.videoLink.visibility,
              updatedAt: lesson.videoLink.updatedAt,
            }
          : null,
      })),
    })),
  }));

  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true,
      name: true,
      email: true,
      registrationCompleted: true,
      createdAt: true,
      studentProfile: true,
      enrollments: {
        include: { course: { select: { title: true, slug: true } } },
      },
    },
  });

  const hydratedStudents = students.map((student) => {
    const rawPhone = student.studentProfile
      ? decryptField(student.studentProfile.phoneEncrypted)
      : '';
    return {
      id: student.id,
      name: student.name,
      email: student.email,
      registrationCompleted: student.registrationCompleted,
      createdAt: student.createdAt,
      targetProgram: student.studentProfile?.targetProgram ?? null,
      preferredMode: student.studentProfile?.preferredMode ?? null,
      maskedPhone: rawPhone ? maskSensitiveValue(rawPhone) : null,
      address: student.studentProfile
        ? decryptField(student.studentProfile.addressEncrypted)
        : null,
      enrolledCourses: student.enrollments.map((e) => e.course.title),
      enrollmentRecords: student.enrollments.map((e) => ({
        id: e.id,
        courseId: e.courseId,
        courseTitle: e.course.title,
        status: e.status,
      })),
    };
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(
      req,
      NextResponse.json({ courses: hydratedCourses, students: hydratedStudents })
    ),
    limit
  );
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'admin-courses-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = createLessonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid payload' },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.type === 'module') {
    if (!data.courseId) {
      return NextResponse.json({ error: 'courseId is required' }, { status: 400 });
    }
    const count = await prisma.module.count({ where: { courseId: data.courseId } });
    const created = await prisma.module.create({
      data: {
        courseId: data.courseId,
        title: data.title.trim(),
        description: data.description?.trim() || null,
        sortOrder: count + 1,
      },
    });
    return applyRateLimitHeaders(
      attachCorsHeaders(req, NextResponse.json({ module: created }, { status: 201 })),
      limit
    );
  }

  if (!data.moduleId) {
    return NextResponse.json({ error: 'moduleId is required' }, { status: 400 });
  }

  let videoId: string | null = null;
  if (data.youtubeUrl?.trim()) {
    videoId = extractYoutubeVideoId(data.youtubeUrl);
    if (!videoId) {
      return NextResponse.json(
        { error: 'Please provide a valid YouTube unlisted URL or 11-character video ID.' },
        { status: 400 }
      );
    }
  }

  const lessonCount = await prisma.lesson.count({ where: { moduleId: data.moduleId } });
  const createdLesson = await prisma.lesson.create({
    data: {
      moduleId: data.moduleId,
      title: data.title.trim(),
      summary: data.description?.trim() || null,
      durationLabel: data.durationLabel?.trim() || 'Video Class',
      sortOrder: lessonCount + 1,
      isPublished: true,
      ...(videoId
        ? {
            videoLink: {
              create: {
                youtubeVideoId: videoId,
                unlistedUrlEncrypted: encryptField(buildCanonicalWatchUrl(videoId)),
                visibility: 'UNLISTED',
                updatedById: auth.session.user.id,
              },
            },
          }
        : {}),
    },
    include: { videoLink: true },
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(req, NextResponse.json({ lesson: createdLesson }, { status: 201 })),
    limit
  );
}
