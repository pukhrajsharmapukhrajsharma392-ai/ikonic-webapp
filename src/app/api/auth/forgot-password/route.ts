import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { enforceCors } from '@/lib/cors';
import { dispatchNotification } from '@/lib/email';
import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { createSecurityTokenPair } from '@/lib/security';

const forgotSchema = z.object({
  email: z.string().email('Please provide a valid registered email address'),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-forgot-password',
    maxRequests: 5,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return buildApiJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid email' },
      400
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true, isActive: true },
  });

  // Always return neutral response to prevent account enumeration
  if (user && user.isActive) {
    const { rawToken, tokenHash } = createSecurityTokenPair();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.securityToken.create({
      data: {
        userId: user.id,
        type: 'PASSWORD_RESET',
        tokenHash,
        expiresAt,
      },
    });

    const resetUrl = `${env.NEXTAUTH_URL.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    await dispatchNotification({
      userId: user.id,
      recipientEmail: user.email,
      eventType: 'PASSWORD_RESET',
      title: 'Password Reset Request',
      message: `Reset your Ikonic Education password using this 1-hour link: ${resetUrl}`,
      htmlBody: `<p>Hello ${user.name || 'User'},</p>
        <p>We received a request to reset your Ikonic Education IMS password. Click below within 1 hour:</p>
        <p><a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#163a70;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Reset Password</a></p>
        <p style="font-size:12px;color:#64748b;">If you did not request this, you can safely ignore this email.</p>`,
      channel: 'BOTH',
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'User',
      targetId: user.id,
      metadata: { email: user.email },
      req,
    });
  }

  return buildApiJson(req, limit, {
    message:
      'If an active account exists for this email, password reset instructions have been sent.',
  });
}
