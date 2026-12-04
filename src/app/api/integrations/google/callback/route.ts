import crypto from 'node:crypto';
import { google } from 'googleapis';
import { NextRequest, NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { encryptField } from '@/lib/crypto';
import { env } from '@/lib/env';
import { createGoogleOAuthClient } from '@/lib/google-client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const baseUrl = env.NEXTAUTH_URL.replace(/\/$/, '');

  try {
    const actor = await requireRoleAndPermission(['ADMIN']);
    const code = req.nextUrl.searchParams.get('code');
    const state = req.nextUrl.searchParams.get('state');
    const oauthErr = req.nextUrl.searchParams.get('error');

    if (oauthErr) {
      return NextResponse.redirect(
        `${baseUrl}/admin/google-drive?error=${encodeURIComponent(oauthErr)}`
      );
    }

    const cookieState = req.cookies.get('ikonic_google_state')?.value;
    if (!code || !state || !cookieState || state !== cookieState) {
      return NextResponse.redirect(`${baseUrl}/admin/google-drive?error=invalid_oauth_state`);
    }

    const [nonce, sig] = state.split('.');
    const expectedSig = crypto
      .createHmac('sha256', env.NEXTAUTH_SECRET)
      .update(`${actor.userId}:${nonce}`)
      .digest('hex');

    if (!nonce || !sig || sig !== expectedSig) {
      return NextResponse.redirect(`${baseUrl}/admin/google-drive?error=state_mismatch`);
    }

    const oauth2Client = createGoogleOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const profile = await oauth2.userinfo.get();
    const connectedEmail = profile.data.email || actor.email;

    const existing = await prisma.googleIntegrationConfig.findUnique({
      where: { id: 'default' },
      select: { oauthRefreshTokenEnc: true },
    });

    const refreshEnc = tokens.refresh_token
      ? encryptField(tokens.refresh_token)
      : existing?.oauthRefreshTokenEnc ?? null;

    await prisma.googleIntegrationConfig.upsert({
      where: { id: 'default' },
      update: {
        authMode: 'OAUTH',
        connectedEmail,
        ...(tokens.access_token
          ? { oauthAccessTokenEnc: encryptField(tokens.access_token) }
          : {}),
        ...(refreshEnc ? { oauthRefreshTokenEnc: refreshEnc } : {}),
        ...(tokens.expiry_date ? { oauthExpiryDate: new Date(tokens.expiry_date) } : {}),
        oauthScopes: tokens.scope || null,
        updatedById: actor.userId,
      },
      create: {
        id: 'default',
        authMode: 'OAUTH',
        connectedEmail,
        oauthAccessTokenEnc: tokens.access_token
          ? encryptField(tokens.access_token)
          : null,
        oauthRefreshTokenEnc: refreshEnc,
        oauthExpiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        oauthScopes: tokens.scope || null,
        updatedById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'GOOGLE_WORKSPACE_OAUTH_CONNECTED',
      targetType: 'GoogleIntegrationConfig',
      targetId: 'default',
      metadata: { connectedEmail },
      req,
    });

    const res = NextResponse.redirect(`${baseUrl}/admin/google-drive?connected=1`);
    res.cookies.delete('ikonic_google_state');
    return res;
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return NextResponse.redirect(
      `${baseUrl}/admin/google-drive?error=${encodeURIComponent(
        err instanceof Error ? err.message : 'oauth_failed'
      )}`
    );
  }
}
