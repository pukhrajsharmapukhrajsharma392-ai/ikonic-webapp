import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { enforceCors } from '@/lib/cors';
import { dispatchNotification } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { hashSecurityToken } from '@/lib/security';

const resetSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-reset-password',
    maxRequests: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return buildApiJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      400
    );
  }

  const tokenHash = hashSecurityToken(parsed.data.token);
  const record = await prisma.securityToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, email: true, isActive: true } } },
  });

  if (
    !record ||
    record.type !== 'PASSWORD_RESET' ||
    record.usedAt ||
    record.expiresAt < new Date() ||
    !record.user.isActive
  ) {
    return buildApiJson(req, limit, { error: 'Password reset link is invalid or expired.' }, 400);
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);

  await prisma.$transaction(async (tx) => {
    await tx.securityToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    // Bump tokenVersion and clear lockouts so all previous sessions are immediately invalidated
    await tx.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });

    await recordAuditLog({
      actorId: record.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      targetType: 'User',
      targetId: record.userId,
      metadata: { email: record.user.email },
      req,
      db: tx,
    });
  });

  await dispatchNotification({
    userId: record.userId,
    recipientEmail: record.user.email,
    eventType: 'SECURITY_ALERT',
    title: 'Your Ikonic Password Was Changed',
    message:
      'Your account password was recently reset and all active sessions were signed out for your security.',
    channel: 'BOTH',
  }).catch(() => undefined);

  return buildApiJson(req, limit, {
    message: 'Password updated successfully. You can now sign in with your new password.',
  });
}
