import { NextResponse } from 'next/server';
import { withAuth } from 'next-auth/middleware';
import { enforceCors } from './lib/cors';

const PROTECTED_API_PREFIXES = [
  '/api/admin',
  '/api/lessons',
  '/api/profile',
  '/api/enrollments',
];

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const token = req.nextauth.token;

    // 1. Strict CORS enforcement on all API endpoints
    if (pathname.startsWith('/api/')) {
      const corsResult = enforceCors(req);
      if (corsResult) return corsResult;

      // Return crisp 401 JSON for unauthenticated protected API requests
      if (PROTECTED_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
        if (!token) {
          return NextResponse.json(
            { error: 'Authentication required.' },
            { status: 401 }
          );
        }
      }
    }

    // 2. Role-Based Access Control for Admin Dashboard & Admin APIs
    if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
      if (!token) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }
        const loginUrl = new URL('/login', req.url);
        loginUrl.searchParams.set('callbackUrl', pathname);
        return NextResponse.redirect(loginUrl);
      }

      if (token.role !== 'ADMIN') {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json(
            { error: 'Forbidden: Administrator role required.' },
            { status: 403 }
          );
        }
        return NextResponse.redirect(new URL('/dashboard?error=unauthorized', req.url));
      }
    }

    // 3. Enforce profile registration completion before accessing student portal or lessons
    if (
      (pathname.startsWith('/learn') || pathname.startsWith('/dashboard')) &&
      token &&
      token.role !== 'ADMIN' &&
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

        // Let API routes enter middleware() so unauthenticated API calls return 401 JSON instead of 307 HTML redirect
        if (pathname.startsWith('/api/')) {
          return true;
        }

        // Redirect unauthenticated page navigations to /login
        if (
          pathname.startsWith('/admin') ||
          pathname.startsWith('/dashboard') ||
          pathname.startsWith('/learn') ||
          pathname.startsWith('/register-profile')
        ) {
          return !!token;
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
    '/dashboard/:path*',
    '/learn/:path*',
    '/register-profile/:path*',
    '/api/:path*',
  ],
};
