import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { authorizeLessonAccess, LessonAccessError } from '@/lib/auth-helpers';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { decryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitErrorResponse,
  type RateLimitResult,
} from '@/lib/rate-limit';
import { extractYoutubeVideoId } from '@/lib/youtube';

const progressSchema = z.object({
  completed: z.boolean().optional(),
  lastPositionSec: z.number().int().min(0).max(86400).optional(),
});

function jsonWithSecurityHeaders(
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

/**
 * Protected lesson stream metadata endpoint.
 * Decrypts and returns the unlisted YouTube Video ID ONLY to authenticated admins or
 * profile-verified students with an ACTIVE enrollment in a published course.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'lesson-read',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return jsonWithSecurityHeaders(req, limit, { error: 'Authentication required' }, 401);
  }

  if (session.user.role !== 'ADMIN' && !session.user.registrationCompleted) {
    return jsonWithSecurityHeaders(
      req,
      limit,
      { error: 'Please complete student registration to watch classes.' },
      403
    );
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.lessonId },
    include: {
      module: {
        include: {
          course: {
            select: { id: true, slug: true, title: true, published: true },
          },
        },
      },
      videoLink: {
        select: {
          unlistedUrlEncrypted: true,
          visibility: true,
          updatedAt: true,
        },
      },
    },
  });

  const isAdmin = session.user.role === 'ADMIN';
  if (!lesson || (!isAdmin && (!lesson.isPublished || !lesson.module.course.published))) {
    return jsonWithSecurityHeaders(req, limit, { error: 'Lesson not found' }, 404);
  }

  if (!isAdmin) {
    try {
      await authorizeLessonAccess(session.user.id, lesson.id);
    } catch (err) {
      const message =
        err instanceof LessonAccessError
          ? err.message
          : 'Please enroll in this course from your dashboard to access its lessons.';
      const status = err instanceof LessonAccessError ? err.status : 403;
      return jsonWithSecurityHeaders(req, limit, { error: message }, status);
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

  const decryptedUrl = lesson.videoLink?.unlistedUrlEncrypted
    ? decryptField(lesson.videoLink.unlistedUrlEncrypted)
    : '';
  const youtubeVideoId = decryptedUrl ? extractYoutubeVideoId(decryptedUrl) : null;

  return jsonWithSecurityHeaders(req, limit, {
    lesson: {
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      durationLabel: lesson.durationLabel,
      moduleTitle: lesson.module.title,
      course: {
        id: lesson.module.course.id,
        slug: lesson.module.course.slug,
        title: lesson.module.course.title,
      },
      youtubeVideoId,
      visibility: lesson.videoLink?.visibility ?? 'UNLISTED',
    },
    progress: progress ?? { completed: false, lastPositionSec: 0 },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'lesson-progress',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return jsonWithSecurityHeaders(req, limit, { error: 'Authentication required' }, 401);
  }

  const isAdmin = session.user.role === 'ADMIN';
  if (!isAdmin && !session.user.registrationCompleted) {
    return jsonWithSecurityHeaders(
      req,
      limit,
      { error: 'Please complete student registration before updating progress.' },
      403
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonWithSecurityHeaders(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = progressSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithSecurityHeaders(req, limit, { error: 'Invalid progress payload' }, 400);
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: params.lessonId },
    select: {
      id: true,
      isPublished: true,
      module: {
        select: {
          course: { select: { published: true } },
        },
      },
    },
  });

  if (!lesson || (!isAdmin && (!lesson.isPublished || !lesson.module.course.published))) {
    return jsonWithSecurityHeaders(req, limit, { error: 'Lesson not found' }, 404);
  }

  if (!isAdmin) {
    try {
      await authorizeLessonAccess(session.user.id, lesson.id);
    } catch (err) {
      const message =
        err instanceof LessonAccessError
          ? err.message
          : 'Unauthorized: Student is not actively enrolled or course is unpublished.';
      const status = err instanceof LessonAccessError ? err.status : 403;
      return jsonWithSecurityHeaders(req, limit, { error: message }, status);
    }
  }

  const progress = await prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId: lesson.id,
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
      lessonId: lesson.id,
      completed: parsed.data.completed ?? false,
      lastPositionSec: parsed.data.lastPositionSec ?? 0,
    },
  });

  return jsonWithSecurityHeaders(req, limit, { progress });
}
