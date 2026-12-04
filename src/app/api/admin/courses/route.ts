import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { recordAuditLog, withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { decryptField, encryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitErrorResponse,
  type RateLimitResult,
} from '@/lib/rate-limit';
import { buildCanonicalWatchUrl, extractYoutubeVideoId } from '@/lib/youtube';

const DEFAULT_STUDENT_LIMIT = 20;
const MAX_STUDENT_LIMIT = 50;

const createLessonSchema = z.object({
  type: z.enum(['module', 'lesson']),
  courseId: z.string().min(1).optional(),
  moduleId: z.string().min(1).optional(),
  title: z.string().min(2).max(140),
  description: z.string().max(400).optional(),
  durationLabel: z.string().max(40).optional(),
  youtubeUrl: z.string().optional(),
});

function parsePaginationParams(req: NextRequest): { limit: number; offset: number } {
  const { searchParams } = req.nextUrl;
  const rawLimit = Number.parseInt(searchParams.get('limit') ?? '', 10);
  const rawOffset = Number.parseInt(searchParams.get('offset') ?? '', 10);

  const limit = Number.isFinite(rawLimit)
    ? Math.min(MAX_STUDENT_LIMIT, Math.max(1, rawLimit))
    : DEFAULT_STUDENT_LIMIT;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  return { limit, offset };
}

function adminJson(
  req: NextRequest,
  limit: RateLimitResult,
  body: unknown,
  status = 200
) {
  return applyRateLimitHeaders(
    withNoStoreHeaders(attachCorsHeaders(req, NextResponse.json(body, { status }))),
    limit
  );
}

async function requireAdmin(req: NextRequest, limit: RateLimitResult) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return {
      error: adminJson(req, limit, { error: 'Authentication required' }, 401),
    };
  }
  if (session.user.role !== 'ADMIN') {
    return {
      error: adminJson(req, limit, { error: 'Forbidden: Admin access only' }, 403),
    };
  }
  return { session };
}

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-courses-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const auth = await requireAdmin(req, limit);
  if (auth.error) return auth.error;

  const { limit: pageLimit, offset: pageOffset } = parsePaginationParams(req);

  const [courses, totalStudents, students] = await Promise.all([
    prisma.course.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        modules: {
          orderBy: { sortOrder: 'asc' },
          include: {
            lessons: {
              orderBy: { sortOrder: 'asc' },
              include: {
                videoLink: {
                  select: {
                    id: true,
                    unlistedUrlEncrypted: true,
                    visibility: true,
                    updatedAt: true,
                  },
                },
              },
            },
          },
        },
        _count: { select: { enrollments: true } },
      },
    }),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.user.findMany({
      where: { role: 'STUDENT' },
      orderBy: { createdAt: 'desc' },
      take: pageLimit,
      skip: pageOffset,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        registrationCompleted: true,
        createdAt: true,
        studentProfile: {
          select: {
            id: true,
            targetProgram: true,
            preferredMode: true,
          },
        },
        enrollments: {
          include: { course: { select: { title: true, slug: true } } },
        },
      },
    }),
  ]);

  const hydratedCourses = courses.map((course) => ({
    ...course,
    modules: course.modules.map((mod) => ({
      ...mod,
      lessons: mod.lessons.map((lesson) => {
        const unlistedUrl = lesson.videoLink
          ? decryptField(lesson.videoLink.unlistedUrlEncrypted)
          : '';
        const youtubeVideoId = unlistedUrl ? extractYoutubeVideoId(unlistedUrl) : null;

        return {
          ...lesson,
          videoLink: lesson.videoLink
            ? {
                id: lesson.videoLink.id,
                youtubeVideoId,
                unlistedUrl,
                visibility: lesson.videoLink.visibility,
                updatedAt: lesson.videoLink.updatedAt,
              }
            : null,
        };
      }),
    })),
  }));

  // Bulk admin queries NEVER decrypt student PII (phone/address/guardian); use /api/admin/students/[studentId]/pii
  const sanitizedStudents = students.map((student) => ({
    id: student.id,
    name: student.name,
    email: student.email,
    isActive: student.isActive,
    registrationCompleted: student.registrationCompleted,
    createdAt: student.createdAt,
    targetProgram: student.studentProfile?.targetProgram ?? null,
    preferredMode: student.studentProfile?.preferredMode ?? null,
    hasProfile: Boolean(student.studentProfile),
    enrolledCourses: student.enrollments.map((e) => e.course.title),
    enrollmentRecords: student.enrollments.map((e) => ({
      id: e.id,
      courseId: e.courseId,
      courseTitle: e.course.title,
      status: e.status,
    })),
  }));

  return adminJson(req, limit, {
    courses: hydratedCourses,
    students: sanitizedStudents,
    pagination: {
      limit: pageLimit,
      offset: pageOffset,
      total: totalStudents,
      hasMore: pageOffset + sanitizedStudents.length < totalStudents,
    },
  });
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-courses-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const auth = await requireAdmin(req, limit);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return adminJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = createLessonSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid payload' },
      400
    );
  }

  const data = parsed.data;

  if (data.type === 'module') {
    if (!data.courseId) {
      return adminJson(req, limit, { error: 'courseId is required' }, 400);
    }

    const courseExists = await prisma.course.findUnique({
      where: { id: data.courseId },
      select: { id: true },
    });
    if (!courseExists) {
      return adminJson(req, limit, { error: 'Course not found' }, 404);
    }

    const created = await prisma.$transaction(async (tx) => {
      const agg = await tx.module.aggregate({
        where: { courseId: data.courseId },
        _max: { sortOrder: true },
      });
      const mod = await tx.module.create({
        data: {
          courseId: data.courseId!,
          title: data.title.trim(),
          description: data.description?.trim() || null,
          sortOrder: (agg._max.sortOrder ?? 0) + 1,
        },
      });
      await recordAuditLog({
        actorId: auth.session.user.id,
        action: 'ADMIN_CREATE_MODULE',
        targetType: 'Module',
        targetId: mod.id,
        metadata: { courseId: data.courseId, title: mod.title },
        req,
        db: tx,
      });
      return mod;
    });

    return adminJson(req, limit, { module: created }, 201);
  }

  if (!data.moduleId) {
    return adminJson(req, limit, { error: 'moduleId is required' }, 400);
  }

  const moduleExists = await prisma.module.findUnique({
    where: { id: data.moduleId },
    select: { id: true, courseId: true },
  });
  if (!moduleExists) {
    return adminJson(req, limit, { error: 'Module not found' }, 404);
  }

  let videoId: string | null = null;
  if (data.youtubeUrl?.trim()) {
    videoId = extractYoutubeVideoId(data.youtubeUrl);
    if (!videoId) {
      return adminJson(
        req,
        limit,
        { error: 'Please provide a valid YouTube unlisted URL or 11-character video ID.' },
        400
      );
    }
  }

  const createdLesson = await prisma.$transaction(async (tx) => {
    const agg = await tx.lesson.aggregate({
      where: { moduleId: data.moduleId },
      _max: { sortOrder: true },
    });

    const lesson = await tx.lesson.create({
      data: {
        moduleId: data.moduleId!,
        title: data.title.trim(),
        summary: data.description?.trim() || null,
        durationLabel: data.durationLabel?.trim() || 'Video Class',
        sortOrder: (agg._max.sortOrder ?? 0) + 1,
        isPublished: true,
        ...(videoId
          ? {
              videoLink: {
                create: {
                  unlistedUrlEncrypted: encryptField(buildCanonicalWatchUrl(videoId)),
                  visibility: 'UNLISTED',
                  updatedById: auth.session.user.id,
                },
              },
            }
          : {}),
      },
      include: {
        videoLink: {
          select: {
            id: true,
            visibility: true,
            updatedAt: true,
          },
        },
      },
    });

    await recordAuditLog({
      actorId: auth.session.user.id,
      action: 'ADMIN_CREATE_LESSON',
      targetType: 'Lesson',
      targetId: lesson.id,
      metadata: {
        moduleId: data.moduleId,
        courseId: moduleExists.courseId,
        title: lesson.title,
        hasVideoLink: Boolean(videoId),
      },
      req,
      db: tx,
    });

    return lesson;
  });

  return adminJson(req, limit, { lesson: createdLesson }, 201);
}

const updateCourseSchema = z.object({
  courseId: z.string().min(1),
  priceInr: z.number().int().min(0).max(500000).optional(),
  published: z.boolean().optional(),
  title: z.string().trim().min(2).max(140).optional(),
});

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-courses-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const auth = await requireAdmin(req, limit);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = updateCourseSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson(req, limit, { error: 'Invalid course update' }, 400);
  }

  const d = parsed.data;
  const updated = await prisma.course.update({
    where: { id: d.courseId },
    data: {
      ...(d.priceInr !== undefined ? { priceInr: d.priceInr } : {}),
      ...(d.published !== undefined ? { published: d.published } : {}),
      ...(d.title ? { title: d.title } : {}),
    },
  });

  await recordAuditLog({
    actorId: auth.session.user.id,
    action: 'ADMIN_UPDATE_COURSE',
    targetType: 'Course',
    targetId: updated.id,
    metadata: { priceInr: d.priceInr, published: d.published },
    req,
  });

  return adminJson(req, limit, { course: updated });
}
