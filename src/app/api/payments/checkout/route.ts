import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import {
  assertParentChildAccess,
  requireAuthenticatedUser,
} from '@/lib/auth-helpers';
import { createCashfreeOrder } from '@/lib/cashfree';
import { enforceCors } from '@/lib/cors';
import { decryptField } from '@/lib/crypto';
import { env, getCashfreeConfig } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode } from '@/lib/security';

const checkoutSchema = z.object({
  courseId: z.string().optional(),
  feeRecordId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'payments-checkout-post',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const cfConfig = getCashfreeConfig();
    if (!cfConfig) {
      return buildApiJson(
        req,
        limit,
        {
          error:
            'Online Cashfree Checkout is awaiting CASHFREE_APP_ID and CASHFREE_SECRET_KEY in environment configuration.',
        },
        503
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.courseId && !parsed.data.feeRecordId)) {
      return buildApiJson(req, limit, { error: 'Specify courseId or feeRecordId' }, 400);
    }

    let targetStudentId = actor.userId;
    let amountInr = 0;
    let courseId: string | null = null;
    let feeRecordId: string | null = null;
    let orderNote = 'Ikonic Education Payment';

    if (parsed.data.feeRecordId) {
      const fee = await prisma.feeRecord.findUnique({
        where: { id: parsed.data.feeRecordId },
      });
      if (!fee || fee.pendingAmount <= 0) {
        return buildApiJson(req, limit, { error: 'Pending fee record not found' }, 404);
      }

      if (actor.role === 'STUDENT' && fee.studentId !== actor.userId) {
        return buildApiJson(req, limit, { error: 'Forbidden fee record' }, 403);
      } else if (actor.role === 'PARENT') {
        await assertParentChildAccess(actor.userId, fee.studentId);
      }

      targetStudentId = fee.studentId;
      amountInr = fee.pendingAmount;
      courseId = fee.courseId;
      feeRecordId = fee.id;
      orderNote = fee.title;
    } else if (parsed.data.courseId) {
      const course = await prisma.course.findUnique({
        where: { id: parsed.data.courseId, published: true },
      });
      if (!course || course.priceInr <= 0) {
        return buildApiJson(req, limit, { error: 'Course not available for checkout' }, 404);
      }

      amountInr = course.priceInr;
      courseId = course.id;
      orderNote = `Course Purchase: ${course.title}`;
    }

    const studentUser = await prisma.user.findUnique({
      where: { id: targetStudentId },
      include: { studentProfile: { select: { phoneEncrypted: true } } },
    });
    if (!studentUser) {
      return buildApiJson(req, limit, { error: 'Student account not found' }, 404);
    }

    let customerPhone = '9999999999';
    if (studentUser.studentProfile?.phoneEncrypted) {
      try {
        customerPhone = decryptField(studentUser.studentProfile.phoneEncrypted);
      } catch {
        customerPhone = '9999999999';
      }
    }

    const receiptCode = generateUniqueCode('PAY');
    const providerOrderId = `IKE_${Date.now()}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const payment = await prisma.paymentTransaction.create({
      data: {
        receiptCode,
        studentId: studentUser.id,
        courseId,
        feeRecordId,
        provider: 'CASHFREE',
        providerOrderId,
        amount: amountInr,
        currency: 'INR',
        status: 'CREATED',
      },
    });

    const baseUrl = env.NEXTAUTH_URL.replace(/\/$/, '');
    const cfOrder = await createCashfreeOrder({
      orderId: providerOrderId,
      amountInr,
      customerId: studentUser.id,
      customerName: studentUser.name || 'Ikonic Student',
      customerEmail: studentUser.email,
      customerPhone,
      returnUrl: `${baseUrl}/student/course-access?order_id={order_id}`,
      notifyUrl: `${baseUrl}/api/webhooks/cashfree`,
      orderNote,
    });

    await prisma.paymentTransaction.update({
      where: { id: payment.id },
      data: {
        paymentSessionId: cfOrder.payment_session_id,
        status: 'PENDING',
      },
    });

    return buildApiJson(req, limit, {
      paymentId: payment.id,
      receiptCode: payment.receiptCode,
      orderId: providerOrderId,
      paymentSessionId: cfOrder.payment_session_id,
      environment: cfConfig.environment,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to initiate Cashfree checkout');
  }
}
