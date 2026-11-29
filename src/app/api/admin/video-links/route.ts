import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { buildCanonicalWatchUrl, extractYoutubeVideoId } from '@/lib/youtube';

const upsertVideoSchema = z.object({
  lessonId: z.string().min(1),
  youtubeUrl: z.string().min(5, 'Enter an unlisted YouTube URL or video ID'),
  title: z.string().min(2).max(140).optional(),
  summary: z.string().max(400).optional(),
  isPublished: z.boolean().optional(),
});

export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'admin-video-put',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
  }

  const body = await req.json();
  const parsed = upsertVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      { status: 400 }
    );
  }

  const { lessonId, youtubeUrl, title, summary, isPublished } = parsed.data;
  const youtubeVideoId = extractYoutubeVideoId(youtubeUrl);
  if (!youtubeVideoId) {
    return NextResponse.json(
      {
        error:
          'Invalid YouTube URL or ID. Paste an unlisted link (e.g. https://youtu.be/...) or 11-character ID.',
      },
      { status: 400 }
    );
  }

  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) {
    return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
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

    return tx.videoLink.upsert({
      where: { lessonId },
      update: {
        youtubeVideoId,
        unlistedUrlEncrypted: encryptedUrl,
        visibility: 'UNLISTED',
        updatedById: session.user.id,
      },
      create: {
        lessonId,
        youtubeVideoId,
        unlistedUrlEncrypted: encryptedUrl,
        visibility: 'UNLISTED',
        updatedById: session.user.id,
      },
    });
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(
      req,
      NextResponse.json({
        message: 'Unlisted video link updated and encrypted at rest.',
        videoLink: {
          id: result.id,
          lessonId: result.lessonId,
          youtubeVideoId: result.youtubeVideoId,
          unlistedUrl: canonicalUrl,
          visibility: result.visibility,
          updatedAt: result.updatedAt,
        },
      })
    ),
    limit
  );
}
