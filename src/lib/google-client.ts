import { google } from 'googleapis';
import { decryptField, encryptField } from './crypto';
import { env, getServiceAccountConfig } from './env';
import { prisma } from './prisma';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/userinfo.email',
];

export function getGoogleWorkspaceRedirectUri(): string {
  return `${env.NEXTAUTH_URL.replace(/\/$/, '')}/api/integrations/google/callback`;
}

export function createGoogleOAuthClient() {
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    getGoogleWorkspaceRedirectUri()
  );
}

export function buildGoogleWorkspaceConsentUrl(state: string): string {
  const oauth2Client = createGoogleOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: GOOGLE_WORKSPACE_SCOPES,
    state,
    include_granted_scopes: true,
  });
}

/**
 * Resolves an authenticated Google API auth client from DB-stored encrypted Admin OAuth tokens
 * or an encrypted / environment-configured Service Account.
 */
export async function getGoogleWorkspaceAuth() {
  const config = await prisma.googleIntegrationConfig.findUnique({
    where: { id: 'default' },
  });

  if (config?.authMode === 'SERVICE_ACCOUNT' || !config?.oauthRefreshTokenEnc) {
    // Try DB-stored Service Account first, then env vars
    if (config?.serviceAccountEmail && config?.serviceAccountKeyEnc) {
      const privateKey = decryptField(config.serviceAccountKeyEnc).replace(/\\n/g, '\n');
      return {
        auth: new google.auth.JWT({
          email: config.serviceAccountEmail,
          key: privateKey,
          scopes: [
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/drive',
          ],
        }),
        config,
      };
    }

    const envSa = getServiceAccountConfig();
    if (envSa) {
      return {
        auth: new google.auth.JWT({
          email: envSa.clientEmail,
          key: envSa.privateKey,
          scopes: [
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/drive',
          ],
        }),
        config,
      };
    }

    if (!config?.oauthRefreshTokenEnc) {
      throw new Error(
        'Google Workspace integration is not connected yet. Connect via Admin Google OAuth or configure Service Account credentials.'
      );
    }
  }

  const oauth2Client = createGoogleOAuthClient();
  const refreshToken = decryptField(config.oauthRefreshTokenEnc);
  const accessToken = config.oauthAccessTokenEnc
    ? decryptField(config.oauthAccessTokenEnc)
    : undefined;

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
    ...(accessToken ? { access_token: accessToken } : {}),
    ...(config.oauthExpiryDate ? { expiry_date: config.oauthExpiryDate.getTime() } : {}),
  });

  oauth2Client.on('tokens', (tokens) => {
    void prisma.googleIntegrationConfig
      .update({
        where: { id: 'default' },
        data: {
          ...(tokens.access_token
            ? { oauthAccessTokenEnc: encryptField(tokens.access_token) }
            : {}),
          ...(tokens.refresh_token
            ? { oauthRefreshTokenEnc: encryptField(tokens.refresh_token) }
            : {}),
          ...(tokens.expiry_date
            ? { oauthExpiryDate: new Date(tokens.expiry_date) }
            : {}),
        },
      })
      .catch(() => undefined);
  });

  return { auth: oauth2Client, config };
}
