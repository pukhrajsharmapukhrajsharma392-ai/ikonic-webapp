import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createSlotSchema = z.object({
  batchId: z.string().min(1),
  teacherId: z.string().optional().nullable(),
  subject: z.string().trim().min(2).max(100),
  dayOfWeek: z.number().int().min(1).max(7),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  room: z.string().trim().max(60).optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'timetable-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const batchIdParam = req.nextUrl.searchParams.get('batchId')?.trim();

    let whereClause: Record<string, unknown> = {
      isActive: true,
      ...(batchIdParam ? { batchId: batchIdParam } : {}),
    };

    if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      whereClause = {
        isActive: true,
        OR: [{ teacherId: actor.userId }, { batchId: { in: batchIds } }],
        ...(batchIdParam ? { batchId: batchIdParam } : {}),
      };
    } else if (actor.role === 'STUDENT') {
      const batchIds = await getStudentBatchIds(actor.userId);
      whereClause.batchId = { in: batchIds };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      const childBatches = await prisma.batchStudent.findMany({
        where: { studentId: { in: childIds }, status: 'ACTIVE' },
        select: { batchId: true },
      });
      whereClause.batchId = { in: childBatches.map((b) => b.batchId) };
    }

    const slots = await prisma.timetableSlot.findMany({
      where: whereClause,
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        batch: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, name: true, email: true } },
        substitutions: {
          where: { date: { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
          orderBy: { date: 'asc' },
          include: {
            substituteTeacher: { select: { id: true, name: true } },
          },
        },
      },
    });

    return buildApiJson(req, limit, { slots });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load timetable');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'timetable-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL'],
      'MANAGE_TIMETABLE'
    );
    const body = await req.json();
    const parsed = createSlotSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid timetable slot' },
        400
      );
    }

    const d = parsed.data;
    if (d.startTime >= d.endTime) {
      return buildApiJson(req, limit, { error: 'End time must be after start time' }, 400);
    }

    // Prevent teacher overlap on the same weekday
    if (d.teacherId) {
      const conflict = await prisma.timetableSlot.findFirst({
        where: {
          teacherId: d.teacherId,
          dayOfWeek: d.dayOfWeek,
          isActive: true,
          startTime: { lt: d.endTime },
          endTime: { gt: d.startTime },
        },
      });
      if (conflict) {
        return buildApiJson(
          req,
          limit,
          { error: `Teacher already scheduled (${conflict.startTime}–${conflict.endTime}).` },
          409
        );
      }
    }

    const slot = await prisma.timetableSlot.create({
      data: {
        batchId: d.batchId,
        teacherId: d.teacherId || null,
        subject: d.subject,
        dayOfWeek: d.dayOfWeek,
        startTime: d.startTime,
        endTime: d.endTime,
        room: d.room || null,
      },
      include: {
        batch: { select: { id: true, name: true } },
        teacher: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'TIMETABLE_SLOT_CREATED',
      targetType: 'TimetableSlot',
      targetId: slot.id,
      metadata: { batchId: d.batchId, dayOfWeek: d.dayOfWeek, startTime: d.startTime },
      req,
    });

    return buildApiJson(req, limit, { slot }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create timetable slot');
  }
}

export async function DELETE(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'timetable-delete',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'MANAGE_TIMETABLE');
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) return buildApiJson(req, limit, { error: 'Slot id is required' }, 400);

    await prisma.timetableSlot.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'TIMETABLE_SLOT_REMOVED',
      targetType: 'TimetableSlot',
      targetId: id,
      req,
    });

    return buildApiJson(req, limit, { deleted: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to delete timetable slot');
  }
}
