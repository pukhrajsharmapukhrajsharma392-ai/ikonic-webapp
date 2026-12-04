import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { refundPaymentAndRevokeAccess } from '@/lib/cashfree';
import { enforceCors } from '@/lib/cors';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const refundSchema = z.object({
  reason: z.string().trim().min(3).max(400),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { paymentId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-payment-refund',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_FEES');
    const body = await req.json();
    const parsed = refundSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Refund reason is required' }, 400);
    }

    const updated = await refundPaymentAndRevokeAccess({
      paymentId: params.paymentId,
      actorId: actor.userId,
      reason: parsed.data.reason,
      req,
    });

    return buildApiJson(req, limit, {
      message: 'Payment marked refunded and linked course/Drive access revoked.',
      payment: updated,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to process refund and revocation');
  }
}
