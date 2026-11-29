import { NextRequest, NextResponse } from 'next/server';

interface BucketRecord {
  timestamps: number[];
}

const store = new Map<string, BucketRecord>();

// Periodic cleanup to avoid unbounded memory growth
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

function pruneExpired(windowMs: number, now: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  const cutoff = now - windowMs;
  store.forEach((record, key) => {
    const active = record.timestamps.filter((ts: number) => ts > cutoff);
    if (active.length === 0) {
      store.delete(key);
    } else {
      record.timestamps = active;
    }
  });
}

export interface RateLimitConfig {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtSeconds: number;
  retryAfterSeconds: number;
}

export function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export function checkRateLimit(
  req: NextRequest,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  pruneExpired(config.windowMs, now);

  const clientId = getClientIdentifier(req);
  const key = `${config.bucket}:${clientId}`;
  const cutoff = now - config.windowMs;

  const existing = store.get(key) ?? { timestamps: [] };
  existing.timestamps = existing.timestamps.filter((ts) => ts > cutoff);

  const allowed = existing.timestamps.length < config.maxRequests;
  if (allowed) {
    existing.timestamps.push(now);
    store.set(key, existing);
  }

  const remaining = Math.max(0, config.maxRequests - existing.timestamps.length);
  const oldest = existing.timestamps[0] ?? now;
  const resetMs = oldest + config.windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));

  return {
    allowed,
    limit: config.maxRequests,
    remaining,
    resetAtSeconds: Math.ceil(resetMs / 1000),
    retryAfterSeconds,
  };
}

export function applyRateLimitHeaders(
  res: NextResponse,
  result: RateLimitResult
): NextResponse {
  res.headers.set('X-RateLimit-Limit', String(result.limit));
  res.headers.set('X-RateLimit-Remaining', String(result.remaining));
  res.headers.set('X-RateLimit-Reset', String(result.resetAtSeconds));
  if (!result.allowed) {
    res.headers.set('Retry-After', String(result.retryAfterSeconds));
  }
  return res;
}

export function rateLimitErrorResponse(result: RateLimitResult): NextResponse {
  const res = NextResponse.json(
    {
      error: 'Too many requests. Please wait a moment before trying again.',
      retryAfterSeconds: result.retryAfterSeconds,
    },
    { status: 429 }
  );
  return applyRateLimitHeaders(res, result);
}
