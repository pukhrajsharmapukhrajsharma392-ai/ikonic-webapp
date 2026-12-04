import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  getLinkedStudentUserIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createWatchlistSchema = z.object({
  studentId: z.string().min(1),
  batchId: z.string().optional().nullable(),
  category: z.enum(['ACADEMIC', 'ATTENDANCE', 'FEE', 'BEHAVIOUR']).default('ACADEMIC'),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  notes: z.string().trim().min(3).max(800),
});

const patchWatchlistSchema = z.object({
  id: z.string().min(1),
  resolved: z.boolean(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'watchlist-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();

    let where = {};
    if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      where = {
        OR: [
          { batchId: { in: batchIds } },
          { student: { batchMemberships: { some: { batchId: { in: batchIds } } } } },
        ],
      };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      where = { studentId: { in: childIds } };
    } else if (actor.role === 'STUDENT') {
      where = { studentId: actor.userId };
    }

    const entries = await prisma.studentWatchlist.findMany({
      where,
      orderBy: [{ resolved: 'asc' }, { createdAt: 'desc' }],
      include: {
        student: { select: { id: true, name: true, email: true } },
        batch: { select: { id: true, name: true } },
        addedBy: { select: { name: true, role: true } },
      },
    });

    return buildApiJson(req, limit, { entries });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch watchlist');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'watchlist-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_WATCHLIST'
    );
    const body = await req.json();
    const parsed = createWatchlistSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid watchlist entry' }, 400);
    }

    const entry = await prisma.studentWatchlist.create({
      data: {
        studentId: parsed.data.studentId,
        batchId: parsed.data.batchId || null,
        category: parsed.data.category,
        severity: parsed.data.severity,
        notes: parsed.data.notes,
        addedById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'WATCHLIST_ADDED',
      targetType: 'StudentWatchlist',
      targetId: entry.id,
      metadata: { studentId: parsed.data.studentId, severity: parsed.data.severity },
      req,
    });

    return buildApiJson(req, limit, { entry }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to add watchlist entry');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'watchlist-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_WATCHLIST'
    );
    const body = await req.json();
    const parsed = patchWatchlistSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid request' }, 400);
    }

    const updated = await prisma.studentWatchlist.update({
      where: { id: parsed.data.id },
      data: { resolved: parsed.data.resolved },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'WATCHLIST_UPDATED',
      targetType: 'StudentWatchlist',
      targetId: updated.id,
      metadata: { resolved: parsed.data.resolved },
      req,
    });

    return buildApiJson(req, limit, { entry: updated });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update watchlist');
  }
}
