import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { requireAuthenticatedUser } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const markReadSchema = z.object({
  id: z.string().optional(),
  markAllRead: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'notifications-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const rawLimit = Number.parseInt(req.nextUrl.searchParams.get('limit') ?? '20', 10);
    const take = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 20;

    const notifications = await prisma.notificationLog.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        eventType: true,
        title: true,
        message: true,
        isRead: true,
        deliveryStatus: true,
        createdAt: true,
      },
    });

    return buildApiJson(req, limit, { notifications });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load notifications');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'notifications-patch',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid request' }, 400);
    }

    if (parsed.data.markAllRead) {
      await prisma.notificationLog.updateMany({
        where: { userId: actor.userId, isRead: false },
        data: { isRead: true },
      });
    } else if (parsed.data.id) {
      await prisma.notificationLog.updateMany({
        where: { id: parsed.data.id, userId: actor.userId },
        data: { isRead: true },
      });
    }

    return buildApiJson(req, limit, { updated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update notifications');
  }
}
