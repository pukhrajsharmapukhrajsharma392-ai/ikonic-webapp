import { NextResponse } from 'next/server';
import type { JWT } from 'next-auth/jwt';
import { withAuth } from 'next-auth/middleware';
import { enforceCors } from './lib/cors';
import type { UserRole } from './types/next-auth';

const PUBLIC_API_PREFIXES = [
  '/api/auth',
  '/api/courses',
  '/api/contact',
  '/api/admission',
  '/api/register',
  '/api/webhooks',
];

const ROLE_ROUTE_ALLOWLIST: Array<{ prefix: string; roles: UserRole[] }> = [
  // Principal-accessible operational views under /admin/*
  { prefix: '/admin/attendance', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/fees', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/reports', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/staff', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/enquiries', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/students', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/batches', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin/timetable', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/admin', roles: ['ADMIN'] },

  // Granular /api/admin/* endpoints that also support role-scoped reads/updates inside handlers
  { prefix: '/api/admin/students/', roles: ['ADMIN'] },
  { prefix: '/api/admin/students', roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] },
  { prefix: '/api/admin/watchlist', roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'] },
  { prefix: '/api/admin', roles: ['ADMIN', 'PRINCIPAL'] },

  { prefix: '/principal', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/api/principal', roles: ['ADMIN', 'PRINCIPAL'] },
  { prefix: '/teacher', roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] },
  { prefix: '/api/teacher', roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] },
  { prefix: '/student', roles: ['ADMIN', 'STUDENT'] },
  { prefix: '/api/student', roles: ['ADMIN', 'STUDENT'] },
  { prefix: '/parent', roles: ['ADMIN', 'PARENT'] },
  { prefix: '/api/parent', roles: ['ADMIN', 'PARENT'] },
];

function isSessionTokenValid(token: JWT | null): token is JWT {
  if (!token || !token.id || token.revoked || token.isActive === false) {
    return false;
  }

  const now = Date.now();
  if (token.roleExpiresAt && now > token.roleExpiresAt) {
    return false;
  }

  if (
    (token.role === 'ADMIN' || token.role === 'PRINCIPAL') &&
    (!token.adminExpiresAt || now > token.adminExpiresAt)
  ) {
    return false;
  }

  return true;
}

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const rawToken = req.nextauth.token;
    const token = isSessionTokenValid(rawToken) ? rawToken : null;

    // 1. Strict CORS enforcement on browser-facing API endpoints (skip server-to-server webhooks & Google OAuth callback)
    if (pathname.startsWith('/api/')) {
      const skipCors =
        pathname.startsWith('/api/webhooks/') ||
        pathname === '/api/integrations/google/callback';

      if (!skipCors) {
        const corsResult = enforceCors(req);
        if (corsResult) return corsResult;
      }

      const isPublicApi = PUBLIC_API_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
      );

      if (!isPublicApi && !token) {
        return NextResponse.json(
          { error: 'Authentication required or session expired.' },
          { status: 401 }
        );
      }
    }

    // 2. Role-Based Access Control across role prefixes (most-specific prefix wins)
    const matchedRule = ROLE_ROUTE_ALLOWLIST.find((rule) => pathname.startsWith(rule.prefix));
    if (matchedRule) {
      if (!token) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json(
            { error: 'Authentication required or session expired.' },
            { status: 401 }
          );
        }
        const loginUrl = new URL('/login', req.url);
        loginUrl.searchParams.set('callbackUrl', pathname);
        return NextResponse.redirect(loginUrl);
      }

      if (!matchedRule.roles.includes(token.role)) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json(
            { error: `Forbidden: Access restricted to ${matchedRule.roles.join(', ')}.` },
            { status: 403 }
          );
        }
        return NextResponse.redirect(new URL('/dashboard?error=unauthorized', req.url));
      }
    }

    // 3. Enforce profile completion for students before accessing classes
    if (
      (pathname.startsWith('/learn') || pathname.startsWith('/student')) &&
      token &&
      token.role === 'STUDENT' &&
      !token.registrationCompleted
    ) {
      return NextResponse.redirect(new URL('/register-profile', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized({ req, token }) {
        const { pathname } = req.nextUrl;

        if (pathname.startsWith('/api/')) {
          return true;
        }

        if (
          pathname.startsWith('/admin') ||
          pathname.startsWith('/principal') ||
          pathname.startsWith('/teacher') ||
          pathname.startsWith('/student') ||
          pathname.startsWith('/parent') ||
          pathname.startsWith('/dashboard') ||
          pathname.startsWith('/learn') ||
          pathname.startsWith('/register-profile')
        ) {
          return isSessionTokenValid(token);
        }

        return true;
      },
    },
    pages: {
      signIn: '/login',
    },
  }
);

export const config = {
  matcher: [
    '/admin/:path*',
    '/principal/:path*',
    '/teacher/:path*',
    '/student/:path*',
    '/parent/:path*',
    '/dashboard/:path*',
    '/learn/:path*',
    '/register-profile/:path*',
    '/api/:path*',
  ],
};
