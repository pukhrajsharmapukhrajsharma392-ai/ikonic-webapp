import { NextRequest, NextResponse } from 'next/server';
import { getAllowedOrigins } from './env';

export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return true; // Same-origin navigation / server calls without Origin header
  const allowed = getAllowedOrigins();
  return allowed.includes(origin);
}

export function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = getAllowedOrigins();
  const resolvedOrigin =
    origin && allowed.includes(origin) ? origin : allowed[0] ?? 'http://localhost:3000';

  return {
    'Access-Control-Allow-Origin': resolvedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  };
}

export function enforceCors(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');

  // Allow explicit same-host origin in local dev when Host matches Origin host
  if (origin && !isOriginAllowed(origin)) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost === host) {
        return null;
      }
    } catch {
      // Malformed origin header rejected below
    }
    return NextResponse.json(
      { error: 'CORS policy: Origin not permitted.' },
      { status: 403 }
    );
  }

  if (req.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 204,
      headers: buildCorsHeaders(origin),
    });
  }

  return null;
}

export function attachCorsHeaders(req: NextRequest, res: NextResponse): NextResponse {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin);
  for (const [key, value] of Object.entries(headers)) {
    res.headers.set(key, value);
  }
  return res;
}
