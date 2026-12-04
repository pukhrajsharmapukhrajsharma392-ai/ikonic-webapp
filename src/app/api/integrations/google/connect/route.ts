import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { env, getServiceAccountConfig } from '@/lib/env';
import { buildGoogleWorkspaceConsentUrl } from '@/lib/google-client';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const configUpdateSchema = z.object({
  authMode: z.enum(['OAUTH', 'SERVICE_ACCOUNT']).optional(),
  spreadsheetId: z.string().trim().max(200).optional().nullable(),
  driveRootFolderId: z.string().trim().max(200).optional().nullable(),
  sheetsAutoSync: z.boolean().optional(),
  driveAutoGrant: z.boolean().optional(),
  serviceAccountEmail: z.string().trim().email().optional().or(z.literal('')),
  serviceAccountPrivateKey: z.string().trim().max(8000).optional(),
  disconnectOAuth: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'google-connect-get',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN']);
    const action = req.nextUrl.searchParams.get('action');

    if (action === 'url') {
      const nonce = crypto.randomBytes(24).toString('hex');
      const sig = crypto
        .createHmac('sha256', env.NEXTAUTH_SECRET)
        .update(`${actor.userId}:${nonce}`)
        .digest('hex');
      const state = `${nonce}.${sig}`;
      const authUrl = buildGoogleWorkspaceConsentUrl(state);

      const res = buildApiJson(req, limit, { authUrl });
      res.cookies.set('ikonic_google_state', state, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        maxAge: 600,
        path: '/api/integrations/google',
      });
      return res;
    }

    const cfg = await prisma.googleIntegrationConfig.findUnique({
      where: { id: 'default' },
    });
    const envSa = getServiceAccountConfig();

    return buildApiJson(req, limit, {
      config: {
        authMode: cfg?.authMode ?? 'OAUTH',
        connectedEmail: cfg?.connectedEmail ?? null,
        oauthConnected: Boolean(cfg?.oauthRefreshTokenEnc),
        oauthScopes: cfg?.oauthScopes ?? null,
        serviceAccountConfigured: Boolean(
          (cfg?.serviceAccountEmail && cfg?.serviceAccountKeyEnc) || envSa
        ),
        serviceAccountEmail: cfg?.serviceAccountEmail ?? envSa?.clientEmail ?? null,
        spreadsheetId: cfg?.spreadsheetId ?? null,
        driveRootFolderId: cfg?.driveRootFolderId ?? null,
        sheetsAutoSync: cfg?.sheetsAutoSync ?? true,
        driveAutoGrant: cfg?.driveAutoGrant ?? true,
        updatedAt: cfg?.updatedAt ?? null,
      },
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to read Google integration config');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'google-config-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN']);
    const body = await req.json();
    const parsed = configUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid Google configuration' },
        400
      );
    }

    const d = parsed.data;
    const updateData: Record<string, unknown> = {
      updatedById: actor.userId,
    };

    if (d.authMode !== undefined) updateData.authMode = d.authMode;
    if (d.spreadsheetId !== undefined) updateData.spreadsheetId = d.spreadsheetId || null;
    if (d.driveRootFolderId !== undefined) updateData.driveRootFolderId = d.driveRootFolderId || null;
    if (d.sheetsAutoSync !== undefined) updateData.sheetsAutoSync = d.sheetsAutoSync;
    if (d.driveAutoGrant !== undefined) updateData.driveAutoGrant = d.driveAutoGrant;

    if (d.serviceAccountEmail) {
      updateData.serviceAccountEmail = d.serviceAccountEmail;
    }
    if (d.serviceAccountPrivateKey) {
      updateData.serviceAccountKeyEnc = encryptField(d.serviceAccountPrivateKey);
    }
    if (d.disconnectOAuth) {
      updateData.oauthAccessTokenEnc = null;
      updateData.oauthRefreshTokenEnc = null;
      updateData.connectedEmail = null;
      updateData.oauthScopes = null;
      updateData.oauthExpiryDate = null;
    }

    const saved = await prisma.googleIntegrationConfig.upsert({
      where: { id: 'default' },
      update: updateData,
      create: {
        id: 'default',
        ...updateData,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'GOOGLE_INTEGRATION_CONFIG_UPDATED',
      targetType: 'GoogleIntegrationConfig',
      targetId: saved.id,
      metadata: {
        authMode: saved.authMode,
        hasSpreadsheetId: Boolean(saved.spreadsheetId),
        hasDriveRoot: Boolean(saved.driveRootFolderId),
      },
      req,
    });

    return buildApiJson(req, limit, { saved: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to save Google integration settings');
  }
}
