import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const progressSchema = z.object({
  completed: z.boolean().optional(),
  lastPositionSec: z.number().int().min(0).max(86400).optional(),
});

/**
 * Protected lesson stream metadata endpoint.
 * Returns the unlisted YouTube Video ID ONLY to authenticated, profile-verified users.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'lesson-read',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      ),
      limit
    );
  }

  if (session.user.role !== 'ADMIN' && !session.user.registrationCompleted) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          { error: 'Please complete student registration to watch classes.' },
          { status: 403 }
        )
      ),
      limit
    );
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.lessonId },
    include: {
      module: {
        include: {
          course: {
            select: { id: true, slug: true, title: true },
          },
        },
      },
      videoLink: {
        select: {
          youtubeVideoId: true,
          visibility: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!lesson || (!lesson.isPublished && session.user.role !== 'ADMIN')) {
    return applyRateLimitHeaders(
      attachCorsHeaders(req, NextResponse.json({ error: 'Lesson not found' }, { status: 404 })),
      limit
    );
  }

  // Ensure student has active enrollment (auto-create enrollment if accessing course portal)
  if (session.user.role !== 'ADMIN') {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: session.user.id,
          courseId: lesson.module.course.id,
        },
      },
    });
    if (!enrollment) {
      return applyRateLimitHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json(
            { error: 'Please enroll in this course from your dashboard to access its lessons.' },
            { status: 403 }
          )
        ),
        limit
      );
    }
  }

  const progress = await prisma.lessonProgress.findUnique({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId: lesson.id,
      },
    },
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(
      req,
      NextResponse.json({
        lesson: {
          id: lesson.id,
          title: lesson.title,
          summary: lesson.summary,
          durationLabel: lesson.durationLabel,
          moduleTitle: lesson.module.title,
          course: lesson.module.course,
          youtubeVideoId: lesson.videoLink?.youtubeVideoId ?? null,
          visibility: lesson.videoLink?.visibility ?? 'UNLISTED',
        },
        progress: progress ?? { completed: false, lastPositionSec: 0 },
      })
    ),
    limit
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'lesson-progress',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = progressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid progress payload' }, { status: 400 });
  }

  const progress = await prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId: params.lessonId,
      },
    },
    update: {
      ...(parsed.data.completed !== undefined ? { completed: parsed.data.completed } : {}),
      ...(parsed.data.lastPositionSec !== undefined
        ? { lastPositionSec: parsed.data.lastPositionSec }
        : {}),
    },
    create: {
      userId: session.user.id,
      lessonId: params.lessonId,
      completed: parsed.data.completed ?? false,
      lastPositionSec: parsed.data.lastPositionSec ?? 0,
    },
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(req, NextResponse.json({ progress })),
    limit
  );
}
