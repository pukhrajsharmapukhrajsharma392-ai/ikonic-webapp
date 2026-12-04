import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildApiJson } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireAuthenticatedUser } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { dispatchNotification } from '@/lib/email';
import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { createSecurityTokenPair, hashSecurityToken } from '@/lib/security';

const verifyConfirmSchema = z.object({
  token: z.string().min(16, 'Invalid verification token'),
});

/**
 * Sends a fresh email verification link for the currently signed-in user.
 */
export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-send-verify',
    maxRequests: 5,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true, email: true, name: true, emailVerified: true },
    });

    if (!user) {
      return buildApiJson(req, limit, { error: 'User account not found' }, 404);
    }
    if (user.emailVerified) {
      return buildApiJson(req, limit, { message: 'Your email address is already verified.' });
    }

    const { rawToken, tokenHash } = createSecurityTokenPair();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.securityToken.create({
      data: {
        userId: user.id,
        type: 'EMAIL_VERIFY',
        tokenHash,
        expiresAt,
      },
    });

    const verifyUrl = `${env.NEXTAUTH_URL.replace(/\/$/, '')}/verify-email?token=${rawToken}`;
    const log = await dispatchNotification({
      userId: user.id,
      recipientEmail: user.email,
      eventType: 'EMAIL_VERIFY',
      title: 'Verify Your Ikonic Education Email',
      message: `Confirm your email address by visiting: ${verifyUrl}`,
      htmlBody: `<p>Hello ${user.name || 'Learner'},</p>
        <p>Please verify your email address for Ikonic Education IMS. This link expires in 24 hours.</p>
        <p><a href="${verifyUrl}" style="display:inline-block;padding:10px 18px;background:#163a70;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Verify Email Address</a></p>`,
      channel: 'BOTH',
    });

    return buildApiJson(req, limit, {
      message:
        log.deliveryStatus === 'SENT'
          ? 'Verification email dispatched. Check your inbox.'
          : 'Verification link generated (SMTP not yet configured on server).',
      deliveryStatus: log.deliveryStatus,
    });
  } catch (err) {
    const status = err instanceof Error && 'status' in err ? Number((err as { status: number }).status) : 400;
    return buildApiJson(
      req,
      limit,
      { error: err instanceof Error ? err.message : 'Unable to send verification link.' },
      status
    );
  }
}

/**
 * Confirms an opaque email verification token via query parameter (`GET /api/auth/verify-email?token=...`)
 * or PUT body.
 */
export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-confirm-verify',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return buildApiJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = verifyConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiJson(req, limit, { error: 'Invalid verification token format' }, 400);
  }

  const tokenHash = hashSecurityToken(parsed.data.token);
  const record = await prisma.securityToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, email: true } } },
  });

  if (
    !record ||
    record.type !== 'EMAIL_VERIFY' ||
    record.usedAt ||
    record.expiresAt < new Date()
  ) {
    return buildApiJson(req, limit, { error: 'Verification link is invalid or expired.' }, 400);
  }

  await prisma.$transaction(async (tx) => {
    await tx.securityToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    await tx.user.update({
      where: { id: record.userId },
      data: { emailVerified: new Date() },
    });
    await recordAuditLog({
      actorId: record.userId,
      action: 'EMAIL_VERIFIED',
      targetType: 'User',
      targetId: record.userId,
      metadata: { email: record.user.email },
      req,
      db: tx,
    });
  });

  return buildApiJson(req, limit, {
    verified: true,
    message: 'Email address verified successfully.',
  });
}

export async function OPTIONS(req: NextRequest) {
  const corsBlock = enforceCors(req);
  return corsBlock ?? new NextResponse(null, { status: 204 });
}
