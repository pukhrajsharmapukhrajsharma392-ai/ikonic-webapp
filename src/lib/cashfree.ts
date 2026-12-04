import crypto from 'node:crypto';
import { recordAuditLog } from './audit';
import { dispatchNotification } from './email';
import { env, getCashfreeConfig } from './env';
import { grantCourseDriveAccess, revokeCourseDriveAccess } from './google-drive';
import { triggerAutoSheetSync } from './google-sheets';
import { prisma } from './prisma';

const CASHFREE_API_VERSION = '2023-08-01';
const MAX_WEBHOOK_AGE_MS = 5 * 60 * 1000;

export interface CreateCashfreeOrderParams {
  orderId: string;
  amountInr: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  notifyUrl: string;
  orderNote?: string;
}

export interface CashfreeOrderResponse {
  cf_order_id: string;
  order_id: string;
  payment_session_id: string;
  order_status: string;
}

export async function createCashfreeOrder(
  params: CreateCashfreeOrderParams
): Promise<CashfreeOrderResponse> {
  const cfg = getCashfreeConfig();
  if (!cfg) {
    throw new Error(
      'Cashfree Payments (CASHFREE_APP_ID / CASHFREE_SECRET_KEY) is not configured on the server.'
    );
  }

  const sanitizedPhone = params.customerPhone.replace(/\D/g, '').slice(-10) || '9999999999';

  const res = await fetch(`${cfg.baseUrl}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': cfg.appId,
      'x-client-secret': cfg.secretKey,
    },
    body: JSON.stringify({
      order_id: params.orderId,
      order_amount: params.amountInr,
      order_currency: 'INR',
      customer_details: {
        customer_id: params.customerId,
        customer_name: params.customerName || 'Ikonic Student',
        customer_email: params.customerEmail,
        customer_phone: sanitizedPhone,
      },
      order_meta: {
        return_url: params.returnUrl,
        notify_url: params.notifyUrl,
      },
      order_note: params.orderNote || 'Ikonic Education Course / Fee Payment',
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.payment_session_id) {
    throw new Error(data?.message || 'Cashfree order creation failed.');
  }

  return data as CashfreeOrderResponse;
}

export async function fetchCashfreeOrder(orderId: string): Promise<{
  order_id: string;
  order_status: string;
  order_amount: number;
  cf_order_id?: string;
}> {
  const cfg = getCashfreeConfig();
  if (!cfg) {
    throw new Error('Cashfree credentials not configured.');
  }

  const res = await fetch(`${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: {
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': cfg.appId,
      'x-client-secret': cfg.secretKey,
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || 'Failed to verify Cashfree order status.');
  }
  return data;
}

/**
 * Cryptographically verifies Cashfree's HMAC-SHA256 webhook signature (`timestamp + rawBody`).
 */
export function verifyCashfreeWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
  timestamp: string | null;
}): { valid: boolean; reason?: string } {
  const cfg = getCashfreeConfig();
  if (!cfg) {
    return { valid: false, reason: 'Cashfree secret key missing on server' };
  }

  const { rawBody, signature, timestamp } = params;
  if (!signature || !timestamp || !rawBody) {
    return { valid: false, reason: 'Missing webhook signature headers or body' };
  }

  const tsNum = Number(timestamp);
  // Support millisecond or second timestamps cleanly while checking freshness
  const tsMs = tsNum < 1e12 ? tsNum * 1000 : tsNum;
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > MAX_WEBHOOK_AGE_MS) {
    return { valid: false, reason: 'Webhook timestamp outside permitted freshness window' };
  }

  const signedPayload = `${timestamp}${rawBody}`;
  const expected = crypto
    .createHmac('sha256', cfg.secretKey)
    .update(signedPayload)
    .digest('base64');

  const sigBuf = Buffer.from(signature.trim(), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Cryptographic signature mismatch' };
  }

  return { valid: true };
}

/**
 * Finalizes a verified payment strictly after backend cryptographic/API verification:
 * updates payment ledger + fee record + activates course enrollment + grants Google Drive folder Viewer access.
 */
export async function completeVerifiedPayment(params: {
  paymentId: string;
  providerPaymentId?: string | null;
  actorId?: string | null;
  req?: Pick<Request, 'headers'>;
}) {
  const payment = await prisma.paymentTransaction.findUnique({
    where: { id: params.paymentId },
    include: {
      student: { select: { id: true, email: true, name: true } },
      course: { select: { id: true, title: true, slug: true } },
      feeRecord: true,
    },
  });

  if (!payment) {
    throw new Error('Payment transaction not found');
  }

  if (payment.status === 'REFUNDED') {
    throw new Error('Cannot complete a refunded transaction');
  }

  // Idempotent: if already VERIFIED, ensure Drive access is granted if still pending
  if (payment.status !== 'VERIFIED') {
    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.update({
        where: { id: payment.id },
        data: {
          status: 'VERIFIED',
          paidAt: new Date(),
          ...(params.providerPaymentId
            ? { providerPaymentId: params.providerPaymentId }
            : {}),
        },
      });

      if (payment.feeRecordId && payment.feeRecord) {
        const nextPaid = payment.feeRecord.paidAmount + payment.amount;
        const nextPending = Math.max(0, payment.feeRecord.totalAmount - nextPaid);
        const nextStatus = nextPending === 0 ? 'PAID' : 'PARTIAL';

        await tx.feeRecord.update({
          where: { id: payment.feeRecordId },
          data: {
            paidAmount: nextPaid,
            pendingAmount: nextPending,
            status: nextStatus,
          },
        });
      }

      if (payment.courseId) {
        await tx.enrollment.upsert({
          where: {
            userId_courseId: {
              userId: payment.studentId,
              courseId: payment.courseId,
            },
          },
          update: { status: 'ACTIVE' },
          create: {
            userId: payment.studentId,
            courseId: payment.courseId,
            status: 'ACTIVE',
          },
        });
      }

      await recordAuditLog({
        actorId: params.actorId || payment.studentId,
        action: 'PAYMENT_VERIFIED',
        targetType: 'PaymentTransaction',
        targetId: payment.id,
        metadata: {
          receiptCode: payment.receiptCode,
          amount: payment.amount,
          courseId: payment.courseId,
          provider: payment.provider,
        },
        req: params.req,
        db: tx,
      });
    });
  }

  // Trigger automatic Google Drive course folder Viewer access for verified course purchases
  let driveResult = null;
  if (payment.courseId) {
    driveResult = await grantCourseDriveAccess({
      userId: payment.studentId,
      courseId: payment.courseId,
      googleEmail: payment.student.email,
      paymentId: payment.id,
      actorId: params.actorId ?? payment.studentId,
    });
  }

  const portalUrl = `${env.NEXTAUTH_URL.replace(/\/$/, '')}/student/dashboard`;
  await dispatchNotification({
    userId: payment.studentId,
    recipientEmail: payment.student.email,
    eventType: payment.courseId ? 'PURCHASE_CONFIRMED' : 'PAYMENT_CONFIRMED',
    title: payment.course
      ? `Course Purchase Confirmed: ${payment.course.title}`
      : `Fee Payment Confirmed (${payment.receiptCode})`,
    message: payment.course
      ? `Payment of ₹${payment.amount} (${payment.receiptCode}) verified for ${payment.course.title}. Access your portal at ${portalUrl}.`
      : `Payment of ₹${payment.amount} (${payment.receiptCode}) verified successfully.`,
    htmlBody: `<p>Hello ${payment.student.name || 'Student'},</p>
      <p>Your payment of <strong>₹${payment.amount.toLocaleString('en-IN')}</strong> (Receipt: <code>${payment.receiptCode}</code>) has been verified.</p>
      ${
        payment.course
          ? `<p>Course unlocked: <strong>${payment.course.title}</strong>. Your Google Drive access status is <strong>${driveResult?.status ?? 'PENDING'}</strong>.</p>`
          : ''
      }
      <p><a href="${portalUrl}" style="color:#163a70;font-weight:bold;">Open Student Dashboard</a></p>`,
    channel: 'BOTH',
  }).catch(() => undefined);

  void triggerAutoSheetSync('FEES', params.actorId ?? payment.studentId);

  return { payment, driveResult };
}

/**
 * Processes an authorized refund/cancellation and automatically revokes Drive course folder access.
 */
export async function refundPaymentAndRevokeAccess(params: {
  paymentId: string;
  actorId: string;
  reason: string;
  req?: Pick<Request, 'headers'>;
}) {
  const payment = await prisma.paymentTransaction.findUnique({
    where: { id: params.paymentId },
    include: {
      student: { select: { id: true, email: true, name: true } },
      course: { select: { id: true, title: true } },
      feeRecord: true,
    },
  });

  if (!payment) {
    throw new Error('Payment transaction not found');
  }
  if (payment.status === 'REFUNDED') {
    return payment;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const refunded = await tx.paymentTransaction.update({
      where: { id: payment.id },
      data: {
        status: 'REFUNDED',
        refundedAt: new Date(),
      },
    });

    if (payment.feeRecordId && payment.feeRecord && payment.status === 'VERIFIED') {
      const nextPaid = Math.max(0, payment.feeRecord.paidAmount - payment.amount);
      const nextPending = Math.max(0, payment.feeRecord.totalAmount - nextPaid);
      await tx.feeRecord.update({
        where: { id: payment.feeRecordId },
        data: {
          paidAmount: nextPaid,
          pendingAmount: nextPending,
          status: nextPaid === 0 ? 'PENDING' : 'PARTIAL',
        },
      });
    }

    if (payment.courseId) {
      await tx.enrollment.updateMany({
        where: { userId: payment.studentId, courseId: payment.courseId },
        data: { status: 'CANCELLED' },
      });
    }

    await recordAuditLog({
      actorId: params.actorId,
      action: 'PAYMENT_REFUNDED_AND_REVOKED',
      targetType: 'PaymentTransaction',
      targetId: payment.id,
      metadata: {
        receiptCode: payment.receiptCode,
        courseId: payment.courseId,
        reason: params.reason,
      },
      req: params.req,
      db: tx,
    });

    return refunded;
  });

  if (payment.courseId) {
    await revokeCourseDriveAccess({
      userId: payment.studentId,
      courseId: payment.courseId,
      reason: params.reason,
      actorId: params.actorId,
    }).catch(() => undefined);
  }

  await dispatchNotification({
    userId: payment.studentId,
    recipientEmail: payment.student.email,
    eventType: 'SECURITY_ALERT',
    title: `Refund Processed & Course Access Revoked (${payment.receiptCode})`,
    message: `Payment ${payment.receiptCode} was marked refunded (${params.reason}). Course access and Google Drive permissions have been revoked.`,
    channel: 'BOTH',
  }).catch(() => undefined);

  void triggerAutoSheetSync('FEES', params.actorId);

  return updated;
}
