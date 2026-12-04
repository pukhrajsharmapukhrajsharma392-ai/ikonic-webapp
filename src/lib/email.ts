import nodemailer from 'nodemailer';
import { getSmtpConfig, env } from './env';
import { prisma } from './prisma';

export type NotificationEventType =
  | 'ADMISSION'
  | 'PURCHASE_CONFIRMED'
  | 'PAYMENT_CONFIRMED'
  | 'DRIVE_GRANTED'
  | 'DRIVE_FAILED'
  | 'FEE_REMINDER'
  | 'ATTENDANCE_ALERT'
  | 'HOMEWORK_NEW'
  | 'ANNOUNCEMENT'
  | 'SECURITY_ALERT'
  | 'EMAIL_VERIFY'
  | 'PASSWORD_RESET';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBrandedEmailHtml(title: string, bodyHtml: string): string {
  const baseUrl = env.NEXTAUTH_URL.replace(/\/$/, '');
  return `
  <div style="background:#f4f6fa;padding:28px 16px;font-family:Arial,Helvetica,sans-serif;color:#111318;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #dce3f0;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0d2244,#163a70);padding:20px 24px;color:#ffffff;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.3px;">IKONIC EDUCATION</div>
        <div style="font-size:11px;opacity:0.85;margin-top:2px;">Institute Management System · Bikaner & Online</div>
      </div>
      <div style="padding:24px;">
        <h2 style="margin:0 0 12px 0;font-size:18px;color:#0d2244;">${escapeHtml(title)}</h2>
        <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
        <div style="margin-top:22px;">
          <a href="${escapeHtml(baseUrl)}/login" style="display:inline-block;background:#163a70;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:999px;">
            Open Ikonic Education Portal
          </a>
        </div>
      </div>
      <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #dce3f0;font-size:11px;color:#64748b;">
        Ikonic Education, JNV Colony, Bikaner · Technology Partner: <strong>YUVA TECH AI</strong>
      </div>
    </div>
  </div>`;
}

async function sendViaSmtpWithRetries(
  to: string,
  subject: string,
  html: string,
  text: string,
  maxRetries = 2
): Promise<{ status: 'SENT' | 'FAILED' | 'SKIPPED'; retries: number; error?: string }> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    return {
      status: 'SKIPPED',
      retries: 0,
      error: 'SMTP credentials (SMTP_USER / SMTP_PASS) not configured yet.',
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  let attempts = 0;
  let lastError = '';

  while (attempts <= maxRetries) {
    try {
      await transporter.sendMail({
        from: smtp.from,
        to,
        subject,
        text,
        html,
      });
      return { status: 'SENT', retries: attempts };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Unknown SMTP error';
      attempts += 1;
      if (attempts <= maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 350 * attempts));
      }
    }
  }

  return {
    status: 'FAILED',
    retries: maxRetries,
    error: lastError,
  };
}

export interface DispatchNotificationInput {
  userId?: string | null;
  recipientEmail?: string | null;
  eventType: NotificationEventType;
  title: string;
  message: string;
  htmlBody?: string;
  channel?: 'IN_APP' | 'EMAIL' | 'BOTH';
}

/**
 * Records an in-app NotificationLog entry and optionally dispatches an SMTP email
 * with automatic retries and persistent delivery status tracking.
 */
export async function dispatchNotification({
  userId = null,
  recipientEmail = null,
  eventType,
  title,
  message,
  htmlBody,
  channel = 'BOTH',
}: DispatchNotificationInput) {
  let deliveryStatus: 'SENT' | 'FAILED' | 'SKIPPED' = 'SENT';
  let retryCount = 0;
  let errorMessage: string | null = null;

  if ((channel === 'EMAIL' || channel === 'BOTH') && recipientEmail) {
    const html = renderBrandedEmailHtml(
      title,
      htmlBody || `<p>${escapeHtml(message)}</p>`
    );
    const mailResult = await sendViaSmtpWithRetries(
      recipientEmail,
      `[Ikonic Education] ${title}`,
      html,
      message
    );
    deliveryStatus = mailResult.status;
    retryCount = mailResult.retries;
    errorMessage = mailResult.error ?? null;
  } else if (channel === 'EMAIL' && !recipientEmail) {
    deliveryStatus = 'SKIPPED';
    errorMessage = 'No recipient email address present.';
  }

  return prisma.notificationLog.create({
    data: {
      userId,
      recipientEmail,
      eventType,
      title,
      message,
      channel,
      deliveryStatus,
      retryCount,
      errorMessage,
    },
  });
}

export async function retryFailedNotification(notificationId: string) {
  const existing = await prisma.notificationLog.findUnique({
    where: { id: notificationId },
  });
  if (!existing || !existing.recipientEmail) {
    return null;
  }

  const html = renderBrandedEmailHtml(
    existing.title,
    `<p>${escapeHtml(existing.message)}</p>`
  );
  const res = await sendViaSmtpWithRetries(
    existing.recipientEmail,
    `[Ikonic Education] ${existing.title}`,
    html,
    existing.message,
    1
  );

  return prisma.notificationLog.update({
    where: { id: existing.id },
    data: {
      deliveryStatus: res.status,
      retryCount: existing.retryCount + res.retries + 1,
      errorMessage: res.error ?? null,
    },
  });
}
