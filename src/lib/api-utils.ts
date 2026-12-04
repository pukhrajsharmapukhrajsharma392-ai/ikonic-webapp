import { NextRequest, NextResponse } from 'next/server';
import { withNoStoreHeaders } from './audit';
import { ApiAuthError } from './auth-helpers';
import { attachCorsHeaders } from './cors';
import {
  applyRateLimitHeaders,
  type RateLimitResult,
} from './rate-limit';

export function buildApiJson(
  req: NextRequest,
  limit: RateLimitResult | null,
  body: unknown,
  status = 200
): NextResponse {
  let res = withNoStoreHeaders(attachCorsHeaders(req, NextResponse.json(body, { status })));
  if (limit) {
    res = applyRateLimitHeaders(res, limit);
  }
  return res;
}

export function handleApiError(
  req: NextRequest,
  limit: RateLimitResult | null,
  error: unknown,
  fallbackMessage = 'Request failed.'
): NextResponse {
  if (error instanceof ApiAuthError) {
    return buildApiJson(req, limit, { error: error.message }, error.status);
  }

  if (error instanceof Error && error.message) {
    console.error('[API Error]', error);
    return buildApiJson(req, limit, { error: error.message }, 400);
  }

  console.error('[API Error]', error);
  return buildApiJson(req, limit, { error: fallbackMessage }, 500);
}

export function parseIntPagination(req: NextRequest, defaultLimit = 25, maxLimit = 100) {
  const { searchParams } = req.nextUrl;
  const rawLimit = Number.parseInt(searchParams.get('limit') ?? '', 10);
  const rawOffset = Number.parseInt(searchParams.get('offset') ?? '', 10);

  const limit = Number.isFinite(rawLimit)
    ? Math.min(maxLimit, Math.max(1, rawLimit))
    : defaultLimit;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  return { limit, offset };
}
