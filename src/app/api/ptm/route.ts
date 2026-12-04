import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  assertParentChildAccess,
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createPtmSchema = z.object({
  scope: z.enum(['INDIVIDUAL', 'CLASS']).default('INDIVIDUAL'),
  title: z.string().trim().min(2).max(160),
  batchId: z.string().optional().nullable(),
  studentId: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  teacherId: z.string().optional().nullable(),
  scheduledAt: z.string().min(4),
  durationMins: z.number().int().min(10).max(180).default(20),
  mode: z.enum(['OFFLINE', 'ONLINE']).default('OFFLINE'),
  locationOrLink: z.string().trim().max(250).optional(),
  agenda: z.string().trim().max(500).optional(),
});

const patchPtmSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  insights: z.string().trim().max(1500).optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'ptm-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    let where: Record<string, unknown> = {};

    if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      const childBatches = await prisma.batchStudent.findMany({
        where: { studentId: { in: childIds }, status: 'ACTIVE' },
        select: { batchId: true },
      });
      where = {
        OR: [
          { parentId: actor.userId },
          { studentId: { in: childIds } },
          { scope: 'CLASS', batchId: { in: childBatches.map((b) => b.batchId) } },
        ],
      };
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      where = {
        OR: [{ teacherId: actor.userId }, { batchId: { in: batchIds } }],
      };
    } else if (actor.role === 'STUDENT') {
      const batchIds = await getStudentBatchIds(actor.userId);
      where = {
        OR: [
          { studentId: actor.userId },
          { scope: 'CLASS', batchId: { in: batchIds } },
        ],
      };
    }

    const ptms = await prisma.pTMSession.findMany({
      where,
      orderBy: { scheduledAt: 'desc' },
      take: 100,
      include: {
        batch: { select: { id: true, name: true } },
        student: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
        teacher: { select: { id: true, name: true } },
      },
    });

    return buildApiJson(req, limit, { ptms });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch PTM sessions');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'ptm-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'],
      'MANAGE_PTM'
    );
    const body = await req.json();
    const parsed = createPtmSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid PTM schedule' },
        400
      );
    }

    const d = parsed.data;
    if (actor.role === 'PARENT') {
      if (d.scope !== 'INDIVIDUAL' || !d.studentId) {
        return buildApiJson(
          req,
          limit,
          { error: 'Parents can only request individual PTMs for their linked children.' },
          403
        );
      }
      await assertParentChildAccess(actor.userId, d.studentId);
    }

    const ptm = await prisma.pTMSession.create({
      data: {
        scope: d.scope,
        title: d.title,
        batchId: d.batchId || null,
        studentId: d.studentId || null,
        parentId: actor.role === 'PARENT' ? actor.userId : d.parentId || null,
        teacherId: actor.role === 'TEACHER' ? actor.userId : d.teacherId || null,
        scheduledAt: new Date(d.scheduledAt),
        durationMins: d.durationMins,
        mode: d.mode,
        locationOrLink: d.locationOrLink || null,
        agenda: d.agenda || null,
        createdById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'PTM_SCHEDULED',
      targetType: 'PTMSession',
      targetId: ptm.id,
      metadata: { scope: d.scope, scheduledAt: d.scheduledAt },
      req,
    });

    return buildApiJson(req, limit, { ptm }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to schedule PTM session');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'ptm-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_PTM'
    );
    const body = await req.json();
    const parsed = patchPtmSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid PTM update' }, 400);
    }

    const updated = await prisma.pTMSession.update({
      where: { id: parsed.data.id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.insights !== undefined ? { insights: parsed.data.insights } : {}),
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'PTM_UPDATED',
      targetType: 'PTMSession',
      targetId: updated.id,
      req,
    });

    return buildApiJson(req, limit, { ptm: updated });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update PTM session');
  }
}
