import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  assertParentChildAccess,
  getLinkedStudentUserIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { completeVerifiedPayment } from '@/lib/cashfree';
import { enforceCors } from '@/lib/cors';
import { dispatchNotification } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode } from '@/lib/security';

const createStructureSchema = z.object({
  action: z.literal('create_structure'),
  title: z.string().trim().min(2).max(120),
  courseId: z.string().optional().nullable(),
  batchId: z.string().optional().nullable(),
  amountInr: z.number().int().positive().max(500000),
  frequency: z.enum(['ONE_TIME', 'MONTHLY', 'QUARTERLY', 'ANNUAL']).default('ONE_TIME'),
});

const assignFeeSchema = z.object({
  action: z.literal('assign_fee'),
  studentId: z.string().min(1),
  courseId: z.string().optional().nullable(),
  feeStructureId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  totalAmount: z.number().int().positive().max(500000),
  dueDate: z.string().min(4),
});

const manualPaymentSchema = z.object({
  action: z.literal('record_payment'),
  feeRecordId: z.string().min(1),
  amount: z.number().int().positive().max(500000),
  provider: z.enum(['MANUAL_CASH', 'MANUAL_UPI', 'BANK_TRANSFER']).default('MANUAL_CASH'),
});

const reminderSchema = z.object({
  feeRecordId: z.string().optional(),
  sendBulkPending: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'fees-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const studentIdParam = req.nextUrl.searchParams.get('studentId')?.trim();

    let feeWhere: Record<string, unknown> = {};
    let paymentWhere: Record<string, unknown> = {};

    if (actor.role === 'STUDENT') {
      feeWhere = { studentId: actor.userId };
      paymentWhere = { studentId: actor.userId };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      if (studentIdParam) {
        await assertParentChildAccess(actor.userId, studentIdParam);
        feeWhere = { studentId: studentIdParam };
        paymentWhere = { studentId: studentIdParam };
      } else {
        feeWhere = { studentId: { in: childIds } };
        paymentWhere = { studentId: { in: childIds } };
      }
    } else if (actor.role !== 'ADMIN' && actor.role !== 'PRINCIPAL') {
      return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
    } else if (studentIdParam) {
      feeWhere = { studentId: studentIdParam };
      paymentWhere = { studentId: studentIdParam };
    }

    const [structures, feeRecords, payments] = await Promise.all([
      prisma.feeStructure.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        include: {
          course: { select: { id: true, title: true } },
          batch: { select: { id: true, name: true } },
        },
      }),
      prisma.feeRecord.findMany({
        where: feeWhere,
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        take: 150,
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              studentProfile: { select: { studentCode: true } },
            },
          },
          course: { select: { id: true, title: true } },
        },
      }),
      prisma.paymentTransaction.findMany({
        where: paymentWhere,
        orderBy: { createdAt: 'desc' },
        take: 150,
        include: {
          student: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true } },
          feeRecord: { select: { id: true, feeCode: true, title: true } },
        },
      }),
    ]);

    return buildApiJson(req, limit, { structures, feeRecords, payments });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load fee records');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'fees-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_FEES');
    const body = await req.json();

    if (body.action === 'create_structure') {
      const parsed = createStructureSchema.safeParse(body);
      if (!parsed.success) {
        return buildApiJson(
          req,
          limit,
          { error: parsed.error.issues[0]?.message ?? 'Invalid fee structure' },
          400
        );
      }
      const d = parsed.data;
      const structure = await prisma.feeStructure.create({
        data: {
          title: d.title,
          courseId: d.courseId || null,
          batchId: d.batchId || null,
          amountInr: d.amountInr,
          frequency: d.frequency,
        },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: 'FEE_STRUCTURE_CREATED',
        targetType: 'FeeStructure',
        targetId: structure.id,
        metadata: { amountInr: d.amountInr },
        req,
      });
      return buildApiJson(req, limit, { structure }, 201);
    }

    if (body.action === 'assign_fee') {
      const parsed = assignFeeSchema.safeParse(body);
      if (!parsed.success) {
        return buildApiJson(
          req,
          limit,
          { error: parsed.error.issues[0]?.message ?? 'Invalid fee assignment' },
          400
        );
      }
      const d = parsed.data;
      const feeRecord = await prisma.feeRecord.create({
        data: {
          feeCode: generateUniqueCode('FEE'),
          studentId: d.studentId,
          courseId: d.courseId || null,
          feeStructureId: d.feeStructureId || null,
          title: d.title,
          totalAmount: d.totalAmount,
          paidAmount: 0,
          pendingAmount: d.totalAmount,
          dueDate: new Date(d.dueDate),
          status: 'PENDING',
        },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: 'FEE_RECORD_ASSIGNED',
        targetType: 'FeeRecord',
        targetId: feeRecord.id,
        metadata: { studentId: d.studentId, totalAmount: d.totalAmount },
        req,
      });
      return buildApiJson(req, limit, { feeRecord }, 201);
    }

    const parsedPay = manualPaymentSchema.safeParse(body);
    if (!parsedPay.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsedPay.error.issues[0]?.message ?? 'Invalid manual payment payload' },
        400
      );
    }

    const p = parsedPay.data;
    const fee = await prisma.feeRecord.findUnique({ where: { id: p.feeRecordId } });
    if (!fee) return buildApiJson(req, limit, { error: 'Fee record not found' }, 404);
    if (p.amount > fee.pendingAmount) {
      return buildApiJson(
        req,
        limit,
        { error: `Amount exceeds pending balance (₹${fee.pendingAmount}).` },
        400
      );
    }

    const txRecord = await prisma.paymentTransaction.create({
      data: {
        receiptCode: generateUniqueCode('PAY'),
        studentId: fee.studentId,
        courseId: fee.courseId,
        feeRecordId: fee.id,
        provider: p.provider,
        amount: p.amount,
        status: 'CREATED',
        recordedById: actor.userId,
      },
    });

    const result = await completeVerifiedPayment({
      paymentId: txRecord.id,
      actorId: actor.userId,
      req,
    });

    return buildApiJson(req, limit, { payment: result.payment }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to process fee operation');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'fees-reminder-patch',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'MANAGE_FEES');
    const body = await req.json();
    const parsed = reminderSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid reminder request' }, 400);
    }

    const targets = await prisma.feeRecord.findMany({
      where: parsed.data.feeRecordId
        ? { id: parsed.data.feeRecordId }
        : { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] }, pendingAmount: { gt: 0 } },
      take: 50,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentProfile: {
              select: {
                parentLinks: {
                  include: {
                    parentProfile: {
                      include: { user: { select: { id: true, email: true } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    let sentCount = 0;
    for (const rec of targets) {
      const dueStr = rec.dueDate.toISOString().slice(0, 10);
      await dispatchNotification({
        userId: rec.student.id,
        recipientEmail: rec.student.email,
        eventType: 'FEE_REMINDER',
        title: `Fee Reminder: ${rec.title} (Due ${dueStr})`,
        message: `Pending balance of ₹${rec.pendingAmount.toLocaleString('en-IN')} is due by ${dueStr}. Ref: ${rec.feeCode}.`,
        channel: 'BOTH',
      });

      for (const link of rec.student.studentProfile?.parentLinks ?? []) {
        await dispatchNotification({
          userId: link.parentProfile.user.id,
          recipientEmail: link.parentProfile.user.email,
          eventType: 'FEE_REMINDER',
          title: `Fee Reminder for ${rec.student.name}: ₹${rec.pendingAmount}`,
          message: `Pending fee of ₹${rec.pendingAmount.toLocaleString('en-IN')} (${rec.title}) for ${rec.student.name} due ${dueStr}.`,
          channel: 'BOTH',
        }).catch(() => undefined);
      }

      await prisma.feeRecord.update({
        where: { id: rec.id },
        data: {
          lastReminderAt: new Date(),
          ...(rec.dueDate < new Date() && rec.pendingAmount > 0 ? { status: 'OVERDUE' } : {}),
        },
      });
      sentCount += 1;
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: 'FEE_REMINDERS_DISPATCHED',
      targetType: 'FeeRecord',
      targetId: parsed.data.feeRecordId || 'BULK',
      metadata: { sentCount },
      req,
    });

    return buildApiJson(req, limit, { sentCount });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to dispatch fee reminders');
  }
}
