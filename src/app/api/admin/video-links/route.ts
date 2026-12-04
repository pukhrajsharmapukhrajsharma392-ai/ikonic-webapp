import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { recordAuditLog, withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitErrorResponse,
  type RateLimitResult,
} from '@/lib/rate-limit';
import { buildCanonicalWatchUrl, extractYoutubeVideoId } from '@/lib/youtube';

const upsertVideoSchema = z.object({
  lessonId: z.string().min(1),
  youtubeUrl: z.string().min(5, 'Enter an unlisted YouTube URL or video ID'),
  title: z.string().min(2).max(140).optional(),
  summary: z.string().max(400).optional(),
  isPublished: z.boolean().optional(),
});

function videoAdminJson(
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

export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-video-put',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return videoAdminJson(req, limit, { error: 'Authentication required' }, 401);
  }
  if (session.user.role !== 'ADMIN') {
    return videoAdminJson(req, limit, { error: 'Forbidden: Admin access only' }, 403);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return videoAdminJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = upsertVideoSchema.safeParse(body);
  if (!parsed.success) {
    return videoAdminJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      400
    );
  }

  const { lessonId, youtubeUrl, title, summary, isPublished } = parsed.data;
  const youtubeVideoId = extractYoutubeVideoId(youtubeUrl);
  if (!youtubeVideoId) {
    return videoAdminJson(
      req,
      limit,
      {
        error:
          'Invalid YouTube URL or ID. Paste an unlisted link (e.g. https://youtu.be/...) or 11-character ID.',
      },
      400
    );
  }

  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) {
    return videoAdminJson(req, limit, { error: 'Lesson not found' }, 404);
  }

  const canonicalUrl = buildCanonicalWatchUrl(youtubeVideoId);
  const encryptedUrl = encryptField(canonicalUrl);

  const result = await prisma.$transaction(async (tx) => {
    if (title || summary !== undefined || isPublished !== undefined) {
      await tx.lesson.update({
        where: { id: lessonId },
        data: {
          ...(title ? { title: title.trim() } : {}),
          ...(summary !== undefined ? { summary: summary.trim() || null } : {}),
          ...(isPublished !== undefined ? { isPublished } : {}),
        },
      });
    }

    const videoLink = await tx.videoLink.upsert({
      where: { lessonId },
      update: {
        unlistedUrlEncrypted: encryptedUrl,
        visibility: 'UNLISTED',
        updatedById: session.user.id,
      },
      create: {
        lessonId,
        unlistedUrlEncrypted: encryptedUrl,
        visibility: 'UNLISTED',
        updatedById: session.user.id,
      },
    });

    await recordAuditLog({
      actorId: session.user.id,
      action: 'ADMIN_UPSERT_VIDEO_LINK',
      targetType: 'VideoLink',
      targetId: videoLink.id,
      metadata: {
        lessonId,
        updatedTitle: Boolean(title),
        updatedPublishedState: isPublished,
      },
      req,
      db: tx,
    });

    return videoLink;
  });

  return videoAdminJson(req, limit, {
    message: 'Unlisted video link updated and encrypted at rest.',
    videoLink: {
      id: result.id,
      lessonId: result.lessonId,
      youtubeVideoId,
      unlistedUrl: canonicalUrl,
      visibility: result.visibility,
      updatedAt: result.updatedAt,
    },
  });
}
