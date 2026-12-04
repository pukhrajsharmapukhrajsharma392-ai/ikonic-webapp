import crypto from 'crypto';
import type { Prisma } from '@prisma/client';
import type { NextResponse } from 'next/server';
import { env } from './env';
import { prisma } from './prisma';
import { getClientIdentifier } from './rate-limit';

type AuditDbClient = Prisma.TransactionClient | typeof prisma;

export interface AuditLogInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  req?: Pick<Request, 'headers'>;
  db?: AuditDbClient;
}

/**
 * Produces a keyed SHA-256 hash of the caller's IP so logs correlate actors without storing raw IP PII.
 */
export function hashClientIp(req?: Pick<Request, 'headers'>): string {
  const clientIp = req ? getClientIdentifier(req) : 'internal';

  return crypto
    .createHmac('sha256', env.NEXTAUTH_SECRET)
    .update(clientIp || 'unknown')
    .digest('hex');
}

/**
 * Prevents shared CDNs, proxies, and browsers from caching sensitive responses.
 */
export function withNoStoreHeaders(res: NextResponse): NextResponse {
  res.headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('Expires', '0');
  return res;
}

/**
 * Persists an administrative security audit event into the AuditLog table.
 */
export async function recordAuditLog({
  actorId,
  action,
  targetType,
  targetId,
  metadata,
  req,
  db = prisma,
}: AuditLogInput): Promise<void> {
  if (!actorId) return;

  await db.auditLog.create({
    data: {
      actorId,
      action,
      targetType,
      targetId: targetId || 'unknown',
      metadata: metadata ? JSON.stringify(metadata) : null,
      ipHash: hashClientIp(req),
    },
  });
}
