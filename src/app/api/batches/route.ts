import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  canTeacherAccessBatch,
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode } from '@/lib/security';

const createBatchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  courseId: z.string().min(1),
  primaryTeacherId: z.string().optional().nullable(),
  mode: z.enum(['OFFLINE', 'ONLINE', 'HYBRID']).default('OFFLINE'),
  classroom: z.string().trim().max(80).optional(),
  scheduleSummary: z.string().trim().max(160).optional(),
  status: z.enum(['ACTIVE', 'UPCOMING', 'COMPLETED', 'ARCHIVED']).default('ACTIVE'),
  studentIds: z.array(z.string()).optional(),
});

const patchBatchSchema = z.object({
  batchId: z.string().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  primaryTeacherId: z.string().optional().nullable(),
  mode: z.enum(['OFFLINE', 'ONLINE', 'HYBRID']).optional(),
  classroom: z.string().trim().max(80).optional(),
  scheduleSummary: z.string().trim().max(160).optional(),
  status: z.enum(['ACTIVE', 'UPCOMING', 'COMPLETED', 'ARCHIVED']).optional(),
  addStudentId: z.string().optional(),
  removeStudentId: z.string().optional(),
  addTeacherId: z.string().optional(),
  removeTeacherId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'batches-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();

    let where = {};
    if (actor.role === 'TEACHER') {
      const ids = await getTeacherBatchIds(actor.userId);
      where = { id: { in: ids } };
    } else if (actor.role === 'STUDENT') {
      const ids = await getStudentBatchIds(actor.userId);
      where = { id: { in: ids } };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      where = { students: { some: { studentId: { in: childIds }, status: 'ACTIVE' } } };
    }

    const batches = await prisma.batch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        primaryTeacher: { select: { id: true, name: true, email: true } },
        teachers: {
          include: { teacher: { select: { id: true, name: true, email: true } } },
        },
        students: {
          where: { status: 'ACTIVE' },
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                studentProfile: { select: { studentCode: true } },
              },
            },
          },
        },
        _count: { select: { students: true, attendance: true, tests: true, homeworks: true } },
      },
    });

    return buildApiJson(req, limit, { batches });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch batches');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'batches-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL'],
      'MANAGE_BATCHES'
    );
    const body = await req.json();
    const parsed = createBatchSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid batch payload' },
        400
      );
    }

    const d = parsed.data;
    const code = generateUniqueCode('BAT');

    const batch = await prisma.$transaction(async (tx) => {
      const created = await tx.batch.create({
        data: {
          code,
          name: d.name,
          courseId: d.courseId,
          primaryTeacherId: d.primaryTeacherId || null,
          mode: d.mode,
          classroom: d.classroom || null,
          scheduleSummary: d.scheduleSummary || null,
          status: d.status,
          ...(d.primaryTeacherId
            ? {
                teachers: {
                  create: {
                    teacherId: d.primaryTeacherId,
                    isPrimary: true,
                  },
                },
              }
            : {}),
          ...(d.studentIds && d.studentIds.length > 0
            ? {
                students: {
                  create: d.studentIds.map((sid) => ({
                    studentId: sid,
                    status: 'ACTIVE',
                  })),
                },
              }
            : {}),
        },
        include: {
          course: { select: { id: true, title: true } },
          primaryTeacher: { select: { id: true, name: true } },
        },
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: 'BATCH_CREATED',
        targetType: 'Batch',
        targetId: created.id,
        metadata: { code, name: created.name, courseId: d.courseId },
        req,
        db: tx,
      });

      return created;
    });

    return buildApiJson(req, limit, { batch }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create batch');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'batches-patch',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER']
    );
    const body = await req.json();
    const parsed = patchBatchSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid batch update payload' }, 400);
    }

    const d = parsed.data;
    if (actor.role === 'TEACHER') {
      const allowed = await canTeacherAccessBatch(actor.userId, d.batchId);
      if (!allowed) {
        return buildApiJson(req, limit, { error: 'Forbidden: Not assigned to this batch' }, 403);
      }
      if (d.addTeacherId || d.removeTeacherId || d.status) {
        return buildApiJson(req, limit, { error: 'Only Admin/Principal can modify teachers or batch status' }, 403);
      }
    }

    await prisma.$transaction(async (tx) => {
      if (d.name || d.primaryTeacherId !== undefined || d.mode || d.classroom !== undefined || d.scheduleSummary !== undefined || d.status) {
        await tx.batch.update({
          where: { id: d.batchId },
          data: {
            ...(d.name ? { name: d.name } : {}),
            ...(d.primaryTeacherId !== undefined ? { primaryTeacherId: d.primaryTeacherId } : {}),
            ...(d.mode ? { mode: d.mode } : {}),
            ...(d.classroom !== undefined ? { classroom: d.classroom } : {}),
            ...(d.scheduleSummary !== undefined ? { scheduleSummary: d.scheduleSummary } : {}),
            ...(d.status ? { status: d.status } : {}),
          },
        });
      }

      if (d.addStudentId) {
        await tx.batchStudent.upsert({
          where: { batchId_studentId: { batchId: d.batchId, studentId: d.addStudentId } },
          update: { status: 'ACTIVE' },
          create: { batchId: d.batchId, studentId: d.addStudentId, status: 'ACTIVE' },
        });
      }

      if (d.removeStudentId) {
        await tx.batchStudent.updateMany({
          where: { batchId: d.batchId, studentId: d.removeStudentId },
          data: { status: 'DROPPED' },
        });
      }

      if (d.addTeacherId) {
        await tx.batchTeacher.upsert({
          where: { batchId_teacherId: { batchId: d.batchId, teacherId: d.addTeacherId } },
          update: {},
          create: { batchId: d.batchId, teacherId: d.addTeacherId },
        });
      }

      if (d.removeTeacherId) {
        await tx.batchTeacher.deleteMany({
          where: { batchId: d.batchId, teacherId: d.removeTeacherId },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'BATCH_UPDATED',
        targetType: 'Batch',
        targetId: d.batchId,
        metadata: d,
        req,
        db: tx,
      });
    });

    return buildApiJson(req, limit, { updated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update batch');
  }
}

export async function DELETE(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'batches-delete',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_BATCHES');
    const batchId = req.nextUrl.searchParams.get('id')?.trim();
    if (!batchId) {
      return buildApiJson(req, limit, { error: 'Batch id is required' }, 400);
    }

    await prisma.batch.update({
      where: { id: batchId },
      data: { status: 'ARCHIVED' },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'BATCH_ARCHIVED',
      targetType: 'Batch',
      targetId: batchId,
      req,
    });

    return buildApiJson(req, limit, { archived: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to archive batch');
  }
}
