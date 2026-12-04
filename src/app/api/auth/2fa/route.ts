import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireAuthenticatedUser } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { decryptField, encryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateTotpSetup, verifyTotpCode } from '@/lib/security';

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('setup') }),
  z.object({
    action: z.literal('enable'),
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app'),
  }),
  z.object({
    action: z.literal('disable'),
    code: z.string().regex(/^\d{6}$/, 'Enter the current 6-digit code to disable 2FA'),
  }),
]);

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-2fa-get',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { twoFactorEnabled: true },
    });

    return buildApiJson(req, limit, {
      twoFactorEnabled: Boolean(user?.twoFactorEnabled),
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Unable to read 2FA settings');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'auth-2fa-post',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid 2FA request' },
        400
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true, email: true, twoFactorEnabled: true, twoFactorSecretEnc: true },
    });
    if (!user) {
      return buildApiJson(req, limit, { error: 'User not found' }, 404);
    }

    if (parsed.data.action === 'setup') {
      const { secretBase32, otpauthUri } = generateTotpSetup(user.email);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          twoFactorSecretEnc: encryptField(secretBase32),
          twoFactorEnabled: false,
        },
      });
      return buildApiJson(req, limit, {
        secret: secretBase32,
        otpauthUri,
      });
    }

    if (!user.twoFactorSecretEnc) {
      return buildApiJson(
        req,
        limit,
        { error: 'Please initialize 2FA setup before verifying.' },
        400
      );
    }

    const secretBase32 = decryptField(user.twoFactorSecretEnc);
    if (!verifyTotpCode(secretBase32, parsed.data.code)) {
      return buildApiJson(req, limit, { error: 'Invalid 6-digit authenticator code.' }, 400);
    }

    const enabling = parsed.data.action === 'enable';
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          twoFactorEnabled: enabling,
          ...(enabling ? {} : { twoFactorSecretEnc: null }),
        },
      });
      await recordAuditLog({
        actorId: user.id,
        action: enabling ? 'USER_2FA_ENABLED' : 'USER_2FA_DISABLED',
        targetType: 'User',
        targetId: user.id,
        req,
        db: tx,
      });
    });

    return buildApiJson(req, limit, {
      twoFactorEnabled: enabling,
      message: enabling
        ? 'Two-factor authentication enabled successfully.'
        : 'Two-factor authentication disabled.',
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update 2FA settings');
  }
}
