import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  canTeacherAccessBatch,
  getStudentBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createTopicSchema = z.object({
  courseId: z.string().min(1),
  batchId: z.string().optional().nullable(),
  unitTitle: z.string().trim().min(2).max(120),
  topicTitle: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional(),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).default('PENDING'),
});

const patchTopicSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'syllabus-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const courseId = req.nextUrl.searchParams.get('courseId')?.trim() || undefined;
    const batchId = req.nextUrl.searchParams.get('batchId')?.trim() || undefined;

    let studentFilter = {};
    if (actor.role === 'STUDENT') {
      const [enrs, batches] = await Promise.all([
        prisma.enrollment.findMany({
          where: { userId: actor.userId, status: 'ACTIVE' },
          select: { courseId: true },
        }),
        getStudentBatchIds(actor.userId),
      ]);
      studentFilter = {
        OR: [
          { courseId: { in: enrs.map((e) => e.courseId) }, batchId: null },
          { batchId: { in: batches } },
        ],
      };
    }

    const topics = await prisma.syllabusTopic.findMany({
      where: {
        ...studentFilter,
        ...(courseId ? { courseId } : {}),
        ...(batchId ? { batchId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        course: { select: { id: true, title: true } },
        batch: { select: { id: true, name: true } },
        updatedBy: { select: { name: true } },
      },
    });

    return buildApiJson(req, limit, { topics });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch syllabus');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'syllabus-post',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'UPDATE_SYLLABUS'
    );
    const body = await req.json();
    const parsed = createTopicSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid syllabus topic' },
        400
      );
    }

    const d = parsed.data;
    if (actor.role === 'TEACHER' && d.batchId) {
      const ok = await canTeacherAccessBatch(actor.userId, d.batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    const agg = await prisma.syllabusTopic.aggregate({
      where: { courseId: d.courseId },
      _max: { sortOrder: true },
    });

    const topic = await prisma.syllabusTopic.create({
      data: {
        courseId: d.courseId,
        batchId: d.batchId || null,
        unitTitle: d.unitTitle,
        topicTitle: d.topicTitle,
        description: d.description || null,
        sortOrder: (agg._max.sortOrder ?? 0) + 1,
        status: d.status,
        completedAt: d.status === 'COMPLETED' ? new Date() : null,
        updatedById: actor.userId,
      },
    });

    return buildApiJson(req, limit, { topic }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create syllabus topic');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'syllabus-patch',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'UPDATE_SYLLABUS'
    );
    const body = await req.json();
    const parsed = patchTopicSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid status payload' }, 400);
    }

    const existing = await prisma.syllabusTopic.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, batchId: true },
    });
    if (!existing) {
      return buildApiJson(req, limit, { error: 'Topic not found' }, 404);
    }

    if (actor.role === 'TEACHER' && existing.batchId) {
      const ok = await canTeacherAccessBatch(actor.userId, existing.batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    const updated = await prisma.syllabusTopic.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        completedAt: parsed.data.status === 'COMPLETED' ? new Date() : null,
        updatedById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'SYLLABUS_TOPIC_UPDATED',
      targetType: 'SyllabusTopic',
      targetId: updated.id,
      metadata: { status: parsed.data.status },
      req,
    });

    return buildApiJson(req, limit, { topic: updated });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update syllabus topic');
  }
}
