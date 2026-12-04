import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const applyLeaveSchema = z.object({
  action: z.literal('apply_leave').optional(),
  leaveType: z.enum(['CASUAL', 'SICK', 'EARNED', 'EMERGENCY']).default('CASUAL'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(5).max(800),
});

const assignSubstituteSchema = z.object({
  action: z.literal('assign_substitute'),
  timetableSlotId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  originalTeacherId: z.string().min(1),
  substituteTeacherId: z.string().min(1),
  leaveApplicationId: z.string().optional().nullable(),
  notes: z.string().max(300).optional(),
});

const reviewLeaveSchema = z.object({
  leaveId: z.string().min(1),
  status: z.enum(['APPROVED', 'REJECTED']),
  reviewNote: z.string().trim().max(400).optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'leave-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL', 'TEACHER']);

    const whereLeaves =
      actor.role === 'TEACHER' ? { staffUserId: actor.userId } : {};

    const [leaves, substitutions] = await Promise.all([
      prisma.leaveApplication.findMany({
        where: whereLeaves,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          staffUser: {
            select: {
              id: true,
              name: true,
              email: true,
              staffProfile: { select: { staffCode: true, designation: true, annualLeaveQuota: true } },
            },
          },
          reviewedBy: { select: { name: true } },
        },
      }),
      prisma.substituteAssignment.findMany({
        where:
          actor.role === 'TEACHER'
            ? {
                OR: [
                  { originalTeacherId: actor.userId },
                  { substituteTeacherId: actor.userId },
                ],
              }
            : {},
        orderBy: { date: 'desc' },
        take: 50,
        include: {
          timetableSlot: {
            include: { batch: { select: { name: true } } },
          },
          originalTeacher: { select: { id: true, name: true } },
          substituteTeacher: { select: { id: true, name: true } },
        },
      }),
    ]);

    return buildApiJson(req, limit, { leaves, substitutions });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load staff leave & substitutions');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'leave-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL', 'TEACHER']);
    const body = await req.json();

    if (body.action === 'assign_substitute') {
      await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'APPROVE_LEAVE');
      const parsedSub = assignSubstituteSchema.safeParse(body);
      if (!parsedSub.success) {
        return buildApiJson(
          req,
          limit,
          { error: parsedSub.error.issues[0]?.message ?? 'Invalid substitution assignment' },
          400
        );
      }

      const d = parsedSub.data;
      if (d.originalTeacherId === d.substituteTeacherId) {
        return buildApiJson(
          req,
          limit,
          { error: 'Substitute teacher must be different from original teacher.' },
          400
        );
      }

      const subDate = new Date(`${d.date}T00:00:00.000Z`);
      const substitution = await prisma.substituteAssignment.upsert({
        where: {
          timetableSlotId_date: { timetableSlotId: d.timetableSlotId, date: subDate },
        },
        update: {
          substituteTeacherId: d.substituteTeacherId,
          leaveApplicationId: d.leaveApplicationId || null,
          notes: d.notes || null,
          assignedById: actor.userId,
        },
        create: {
          timetableSlotId: d.timetableSlotId,
          date: subDate,
          originalTeacherId: d.originalTeacherId,
          substituteTeacherId: d.substituteTeacherId,
          leaveApplicationId: d.leaveApplicationId || null,
          notes: d.notes || null,
          assignedById: actor.userId,
        },
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: 'SUBSTITUTE_TEACHER_ASSIGNED',
        targetType: 'SubstituteAssignment',
        targetId: substitution.id,
        metadata: { date: d.date, substituteTeacherId: d.substituteTeacherId },
        req,
      });

      return buildApiJson(req, limit, { substitution }, 201);
    }

    const parsedLeave = applyLeaveSchema.safeParse(body);
    if (!parsedLeave.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsedLeave.error.issues[0]?.message ?? 'Invalid leave request' },
        400
      );
    }

    const d = parsedLeave.data;
    const start = new Date(`${d.startDate}T00:00:00.000Z`);
    const end = new Date(`${d.endDate}T00:00:00.000Z`);
    if (end < start) {
      return buildApiJson(req, limit, { error: 'End date cannot precede start date' }, 400);
    }

    const leave = await prisma.leaveApplication.create({
      data: {
        staffUserId: actor.userId,
        leaveType: d.leaveType,
        startDate: start,
        endDate: end,
        reason: d.reason,
        status: 'PENDING',
      },
    });

    return buildApiJson(req, limit, { leave }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to process leave operation');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'leave-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'APPROVE_LEAVE');
    const body = await req.json();
    const parsed = reviewLeaveSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid leave review' }, 400);
    }

    const updated = await prisma.leaveApplication.update({
      where: { id: parsed.data.leaveId },
      data: {
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote || null,
        reviewedById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: `LEAVE_${parsed.data.status}`,
      targetType: 'LeaveApplication',
      targetId: updated.id,
      req,
    });

    return buildApiJson(req, limit, { leave: updated });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to review leave application');
  }
}
