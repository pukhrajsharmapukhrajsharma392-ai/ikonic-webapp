import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  completeVerifiedPayment,
  refundPaymentAndRevokeAccess,
  verifyCashfreeWebhookSignature,
} from '@/lib/cashfree';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Cryptographically verified Cashfree PG Webhook endpoint.
 * Captures raw text BEFORE parsing JSON, verifies HMAC-SHA256 signature & freshness,
 * prevents duplicate webhook replays, and triggers verified course Drive access or revocation.
 */
export async function POST(req: NextRequest) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Unable to read raw body' }, { status: 400 });
  }

  const signature = req.headers.get('x-webhook-signature');
  const timestamp = req.headers.get('x-webhook-timestamp');
  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

  const sigCheck = verifyCashfreeWebhookSignature({
    rawBody,
    signature,
    timestamp,
  });

  let eventData: Record<string, unknown> = {};
  try {
    eventData = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body' }, { status: 400 });
  }

  const eventType = String(eventData.type ?? 'UNKNOWN');
  const dataObj = (eventData.data ?? {}) as Record<string, unknown>;
  const orderObj = (dataObj.order ?? {}) as Record<string, unknown>;
  const paymentObj = (dataObj.payment ?? {}) as Record<string, unknown>;
  const refundObj = (dataObj.refund ?? {}) as Record<string, unknown>;

  const providerOrderId = orderObj.order_id ? String(orderObj.order_id) : null;
  const eventId =
    String(
      paymentObj.cf_payment_id ||
        refundObj.cf_refund_id ||
        `${eventType}_${providerOrderId || 'none'}_${timestamp || payloadHash.slice(0, 12)}`
    );

  if (!sigCheck.valid) {
    await prisma.paymentWebhookLog
      .create({
        data: {
          provider: 'CASHFREE',
          eventId: `REJECTED_${payloadHash.slice(0, 24)}`,
          eventType,
          providerOrderId,
          signatureValid: false,
          payloadHash,
          status: 'REJECTED',
          errorMessage: sigCheck.reason || 'Invalid signature',
        },
      })
      .catch(() => undefined);

    return NextResponse.json(
      { error: sigCheck.reason || 'Invalid webhook signature' },
      { status: 401 }
    );
  }

  // Deduplicate replays via unique [provider, eventId]
  const existingLog = await prisma.paymentWebhookLog.findUnique({
    where: { provider_eventId: { provider: 'CASHFREE', eventId } },
  });
  if (existingLog) {
    return NextResponse.json({ received: true, duplicate: true }, { status: 200 });
  }

  try {
    if (!providerOrderId) {
      await prisma.paymentWebhookLog.create({
        data: {
          provider: 'CASHFREE',
          eventId,
          eventType,
          providerOrderId: null,
          signatureValid: true,
          payloadHash,
          status: 'PROCESSED',
          errorMessage: 'Ignored non-order webhook event',
        },
      });
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const payment = await prisma.paymentTransaction.findUnique({
      where: { providerOrderId },
    });

    if (!payment) {
      await prisma.paymentWebhookLog.create({
        data: {
          provider: 'CASHFREE',
          eventId,
          eventType,
          providerOrderId,
          signatureValid: true,
          payloadHash,
          status: 'ERROR',
          errorMessage: 'Order ID not matched in local ledger',
        },
      });
      return NextResponse.json({ error: 'Unknown order' }, { status: 404 });
    }

    if (eventType === 'PAYMENT_SUCCESS_WEBHOOK' && paymentObj.payment_status === 'SUCCESS') {
      const paidAmount = Number(paymentObj.payment_amount ?? orderObj.order_amount ?? 0);
      if (Math.round(paidAmount) !== payment.amount) {
        await prisma.paymentWebhookLog.create({
          data: {
            provider: 'CASHFREE',
            eventId,
            eventType,
            providerOrderId,
            signatureValid: true,
            payloadHash,
            status: 'REJECTED',
            errorMessage: `Amount mismatch: expected ${payment.amount}, got ${paidAmount}`,
          },
        });
        return NextResponse.json({ error: 'Payment amount mismatch' }, { status: 400 });
      }

      await completeVerifiedPayment({
        paymentId: payment.id,
        providerPaymentId: paymentObj.cf_payment_id ? String(paymentObj.cf_payment_id) : undefined,
        actorId: payment.studentId,
        req,
      });
    } else if (
      eventType === 'PAYMENT_FAILED_WEBHOOK' ||
      paymentObj.payment_status === 'FAILED'
    ) {
      await prisma.paymentTransaction.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });
    } else if (
      eventType === 'REFUND_STATUS_WEBHOOK' &&
      String(refundObj.refund_status || '').toUpperCase() === 'SUCCESS'
    ) {
      await refundPaymentAndRevokeAccess({
        paymentId: payment.id,
        actorId: payment.studentId,
        reason: 'Automated revocation via Cashfree Refund Webhook',
        req,
      });
    }

    await prisma.paymentWebhookLog.create({
      data: {
        provider: 'CASHFREE',
        eventId,
        eventType,
        providerOrderId,
        signatureValid: true,
        payloadHash,
        status: 'PROCESSED',
      },
    });

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Webhook processing error';
    await prisma.paymentWebhookLog
      .create({
        data: {
          provider: 'CASHFREE',
          eventId,
          eventType,
          providerOrderId,
          signatureValid: true,
          payloadHash,
          status: 'ERROR',
          errorMessage: errMsg.slice(0, 500),
        },
      })
      .catch(() => undefined);

    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
