import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  NEXTAUTH_URL: z.string().url('NEXTAUTH_URL must be a valid URL'),
  NEXTAUTH_SECRET: z
    .string()
    .min(32, 'NEXTAUTH_SECRET must be at least 32 characters long'),
  ENCRYPTION_KEY: z
    .string()
    .regex(
      /^[0-9a-fA-F]{64}$/,
      'ENCRYPTION_KEY must be a 64-character hex string (32 bytes for AES-256-GCM)'
    ),
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID must be set'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET must be set'),
  ADMIN_EMAILS: z.string().default('rohit@ikoniceducation.in'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),
  UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal('')),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  KV_REST_API_URL: z.string().url().optional().or(z.literal('')),
  KV_REST_API_TOKEN: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  CASHFREE_APP_ID: z.string().optional(),
  CASHFREE_SECRET_KEY: z.string().optional(),
  CASHFREE_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_SECURE: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,
  NEXTAUTH_URL: process.env.NEXTAUTH_URL,
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  KV_REST_API_URL: process.env.KV_REST_API_URL,
  KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN,
  BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
  CASHFREE_APP_ID: process.env.CASHFREE_APP_ID,
  CASHFREE_SECRET_KEY: process.env.CASHFREE_SECRET_KEY,
  CASHFREE_ENV: process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox',
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: process.env.SMTP_PORT,
  SMTP_SECURE: process.env.SMTP_SECURE,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  SMTP_FROM: process.env.SMTP_FROM,
  GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => ` - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid server environment configuration:\n${details}`);
}

export const env = parsed.data;

export function isGoogleOAuthConfigured(): boolean {
  return (
    !env.GOOGLE_CLIENT_ID.startsWith('REPLACE_WITH_') &&
    !env.GOOGLE_CLIENT_SECRET.startsWith('REPLACE_WITH_')
  );
}

export function getAdminEmailSet(): Set<string> {
  return new Set(
    env.ADMIN_EMAILS.split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function getAllowedOrigins(): string[] {
  return env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Resolves distributed Redis REST credentials from Upstash / Vercel KV environment variables.
 */
export function getUpstashConfig(): { url: string; token: string } | null {
  const url =
    env.UPSTASH_REDIS_REST_URL?.trim() || env.KV_REST_API_URL?.trim() || '';
  const token =
    env.UPSTASH_REDIS_REST_TOKEN?.trim() || env.KV_REST_API_TOKEN?.trim() || '';

  if (!url || !token) {
    return null;
  }

  return { url, token };
}

export function getCashfreeConfig(): {
  appId: string;
  secretKey: string;
  environment: 'sandbox' | 'production';
  baseUrl: string;
} | null {
  const appId = env.CASHFREE_APP_ID?.trim() || '';
  const secretKey = env.CASHFREE_SECRET_KEY?.trim() || '';
  if (!appId || !secretKey) return null;

  const environment = env.CASHFREE_ENV;
  return {
    appId,
    secretKey,
    environment,
    baseUrl:
      environment === 'production'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg',
  };
}

export function getSmtpConfig(): {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
} | null {
  const host = env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const user = env.SMTP_USER?.trim() || '';
  const pass = env.SMTP_PASS?.trim() || '';
  if (!user || !pass) return null;

  const port = Number.parseInt(env.SMTP_PORT || '465', 10) || 465;
  const secure =
    env.SMTP_SECURE !== undefined ? env.SMTP_SECURE === 'true' : port === 465;
  const from = env.SMTP_FROM?.trim() || `Ikonic Education <${user}>`;

  return { host, port, secure, user, pass, from };
}

export function getServiceAccountConfig(): {
  clientEmail: string;
  privateKey: string;
} | null {
  const clientEmail = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || '';
  const rawKey = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim() || '';
  if (!clientEmail || !rawKey) return null;

  return {
    clientEmail,
    privateKey: rawKey.replace(/\\n/g, '\n'),
  };
}

export function isBlobConfigured(): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN?.trim());
}
