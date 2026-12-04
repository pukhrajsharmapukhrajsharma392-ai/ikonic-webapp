import { NextRequest } from 'next/server';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import {
  assertParentChildAccess,
  requireAuthenticatedUser,
} from '@/lib/auth-helpers';
import { completeVerifiedPayment, fetchCashfreeOrder } from '@/lib/cashfree';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Verifies a Cashfree order server-to-server directly with Cashfree API after redirect return.
 * Never unlocks courses or Drive folders without backend Cashfree PAID confirmation.
 */
export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'payments-verify-get',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const orderId = req.nextUrl.searchParams.get('orderId')?.trim();
    if (!orderId) {
      return buildApiJson(req, limit, { error: 'orderId is required' }, 400);
    }

    const payment = await prisma.paymentTransaction.findUnique({
      where: { providerOrderId: orderId },
    });
    if (!payment) {
      return buildApiJson(req, limit, { error: 'Order record not found' }, 404);
    }

    if (actor.role === 'STUDENT' && payment.studentId !== actor.userId) {
      return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
    } else if (actor.role === 'PARENT') {
      await assertParentChildAccess(actor.userId, payment.studentId);
    }

    const cfOrder = await fetchCashfreeOrder(orderId);
    if (cfOrder.order_status !== 'PAID') {
      return buildApiJson(req, limit, {
        verified: false,
        orderStatus: cfOrder.order_status,
        message: 'Payment is not confirmed PAID by Cashfree yet.',
      });
    }

    if (Math.round(cfOrder.order_amount) !== payment.amount) {
      return buildApiJson(
        req,
        limit,
        { verified: false, error: 'Verified Cashfree order amount mismatch.' },
        400
      );
    }

    const result = await completeVerifiedPayment({
      paymentId: payment.id,
      providerPaymentId: cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : undefined,
      actorId: actor.userId,
      req,
    });

    return buildApiJson(req, limit, {
      verified: true,
      orderStatus: 'PAID',
      receiptCode: payment.receiptCode,
      driveStatus: result.driveResult?.status ?? null,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Payment verification failed');
  }
}
