import { NextRequest, NextResponse } from 'next/server';
import { env, getAllowedOrigins } from './env';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

/**
 * Normalizes NEXTAUTH_URL and ALLOWED_ORIGINS into a strict Set of exact origins
 * (`scheme://host[:port]`), ignoring malformed entries.
 */
function getAllowedOriginSet(): Set<string> {
  const candidates = [env.NEXTAUTH_URL, ...getAllowedOrigins()];
  const allowed = new Set<string>();

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      allowed.add(new URL(candidate).origin);
    } catch {
      // Ignore malformed origin entries safely
    }
  }

  return allowed;
}

/**
 * Checks whether an Origin header matches the normalized allow-list exactly.
 */
export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  try {
    const normalizedOrigin = new URL(origin).origin;
    return getAllowedOriginSet().has(normalizedOrigin);
  } catch {
    return false;
  }
}

export function buildCorsHeaders(origin: string | null): Record<string, string> {
  if (!origin) {
    return { Vary: 'Origin' };
  }

  try {
    const normalizedOrigin = new URL(origin).origin;
    if (!getAllowedOriginSet().has(normalizedOrigin)) {
      return { Vary: 'Origin' };
    }

    return {
      'Access-Control-Allow-Origin': normalizedOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin',
    };
  } catch {
    return { Vary: 'Origin' };
  }
}

/**
 * Strictly enforces allow-listed origins across API routes without falling back
 * to client-supplied Host headers.
 * - Any request carrying a disallowed or malformed Origin returns 403.
 * - State-changing / preflight requests without an Origin header return 403.
 */
export function enforceCors(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  const method = req.method.toUpperCase();

  if (origin !== null) {
    if (!isOriginAllowed(origin)) {
      return NextResponse.json(
        { error: 'CORS policy: Origin not permitted.' },
        { status: 403, headers: { Vary: 'Origin' } }
      );
    }
  } else if (STATE_CHANGING_METHODS.has(method)) {
    return NextResponse.json(
      { error: 'CORS policy: Origin header required for state-changing requests.' },
      { status: 403, headers: { Vary: 'Origin' } }
    );
  }

  if (method === 'OPTIONS') {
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
