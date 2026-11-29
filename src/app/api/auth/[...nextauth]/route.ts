import NextAuth from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const nextAuthHandler = NextAuth(authOptions);

export async function GET(
  req: NextRequest,
  context: { params: { nextauth: string[] } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'auth-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const response = (await nextAuthHandler(req, context)) as NextResponse;
  applyRateLimitHeaders(response, limit);
  return attachCorsHeaders(req, response);
}

export async function POST(
  req: NextRequest,
  context: { params: { nextauth: string[] } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'auth-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const response = (await nextAuthHandler(req, context)) as NextResponse;
  applyRateLimitHeaders(response, limit);
  return attachCorsHeaders(req, response);
}

export async function OPTIONS(req: NextRequest) {
  const corsBlock = enforceCors(req);
  return corsBlock ?? new NextResponse(null, { status: 204 });
}
