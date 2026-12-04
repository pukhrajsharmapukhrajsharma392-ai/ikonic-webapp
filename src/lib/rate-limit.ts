import { NextRequest, NextResponse } from 'next/server';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { env, getUpstashConfig } from './env';

type RatelimitDuration = Parameters<typeof Ratelimit.slidingWindow>[1];

let cachedRedisClient: Redis | null | undefined;
let warnedMissingRedis = false;
const limiterCache = new Map<string, Ratelimit>();

function getRedisClient(): Redis | null {
  if (cachedRedisClient !== undefined) {
    return cachedRedisClient;
  }

  const config = getUpstashConfig();
  if (!config) {
    cachedRedisClient = null;
    return null;
  }

  cachedRedisClient = new Redis({
    url: config.url,
    token: config.token,
  });
  return cachedRedisClient;
}

function getLimiter(config: RateLimitConfig, redis: Redis): Ratelimit {
  const windowSeconds = Math.max(1, Math.ceil(config.windowMs / 1000));
  const cacheKey = `${config.bucket}:${config.maxRequests}:${windowSeconds}`;
  const existing = limiterCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const duration = `${windowSeconds} s` as RatelimitDuration;
  const ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(config.maxRequests, duration),
    prefix: `ikonic:rl:${config.bucket}`,
    ephemeralCache: false,
  });

  limiterCache.set(cacheKey, ratelimit);
  return ratelimit;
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
  unavailable?: boolean;
}

/**
 * Extracts client IP preferring Vercel's platform-validated edge header to prevent XFF spoofing.
 */
export function getClientIdentifier(req: Pick<Request, 'headers'>): string {
  const vercelForwarded = req.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const firstIp = vercelForwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  return '127.0.0.1';
}

/**
 * Enforces a distributed sliding-window rate limit backed by Upstash Redis.
 */
export async function checkRateLimit(
  req: NextRequest,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowSeconds = Math.max(1, Math.ceil(config.windowMs / 1000));
  const fallbackResetSeconds = Math.ceil((now + config.windowMs) / 1000);

  const redis = getRedisClient();
  if (!redis) {
    if (env.NODE_ENV === 'production') {
      console.error(
        '[rate-limit] Upstash Redis credentials are missing in production; failing closed.'
      );
      return {
        allowed: false,
        limit: config.maxRequests,
        remaining: 0,
        resetAtSeconds: fallbackResetSeconds,
        retryAfterSeconds: 60,
        unavailable: true,
      };
    }

    if (!warnedMissingRedis) {
      warnedMissingRedis = true;
      console.warn(
        '[rate-limit] Upstash Redis credentials missing in non-production; bypassing distributed check.'
      );
    }

    return {
      allowed: true,
      limit: config.maxRequests,
      remaining: config.maxRequests,
      resetAtSeconds: fallbackResetSeconds,
      retryAfterSeconds: windowSeconds,
    };
  }

  try {
    const clientId = getClientIdentifier(req);
    const limiter = getLimiter(config, redis);
    const { success, limit, remaining, reset } = await limiter.limit(clientId);
    const resetAtSeconds = Math.ceil(reset / 1000);
    const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));

    return {
      allowed: success,
      limit,
      remaining: Math.max(0, remaining),
      resetAtSeconds,
      retryAfterSeconds,
    };
  } catch (err) {
    console.error('[rate-limit] Distributed rate-limit check failed:', err);
    if (env.NODE_ENV === 'production') {
      return {
        allowed: false,
        limit: config.maxRequests,
        remaining: 0,
        resetAtSeconds: fallbackResetSeconds,
        retryAfterSeconds: 30,
        unavailable: true,
      };
    }

    return {
      allowed: true,
      limit: config.maxRequests,
      remaining: config.maxRequests,
      resetAtSeconds: fallbackResetSeconds,
      retryAfterSeconds: windowSeconds,
    };
  }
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
  if (result.unavailable) {
    const res = NextResponse.json(
      {
        error: 'Rate-limiting service temporarily unavailable. Please try again shortly.',
        retryAfterSeconds: result.retryAfterSeconds,
      },
      { status: 503 }
    );
    return applyRateLimitHeaders(res, result);
  }

  const res = NextResponse.json(
    {
      error: 'Too many requests. Please wait a moment before trying again.',
      retryAfterSeconds: result.retryAfterSeconds,
    },
    { status: 429 }
  );
  return applyRateLimitHeaders(res, result);
}
