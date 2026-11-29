# Security Policy

## Security Architecture

Ikonic Education enforces multiple defense-in-depth controls across authentication, storage, and transport layers:

- **Role-Based Access Control (`src/middleware.ts`)**:
  - Protects `/admin` and `/api/admin/*` strictly for `ADMIN` sessions.
  - Blocks unauthenticated access to `/dashboard`, `/learn/*`, `/register-profile`, and protected API endpoints (`/api/lessons/*`, `/api/profile`, `/api/enrollments`).
- **Encryption at Rest (`src/lib/crypto.ts`)**:
  - Student contact PII (`phoneEncrypted`, `addressEncrypted`, `guardianNameEncrypted`) and private unlisted lesson URLs (`unlistedUrlEncrypted`) are encrypted using **AES-256-GCM** before database writes.
- **CORS & Rate Limiting (`src/lib/cors.ts`, `src/lib/rate-limit.ts`)**:
  - Enforces an origin allow-list (`ALLOWED_ORIGINS` plus explicit same-host checks) on `/api/*`.
  - Applies sliding-window rate limits per client IP and bucket with `X-RateLimit-*` response headers.
- **HTTP Security Headers (`next.config.mjs`)**:
  - Sends `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
- **Environment Validation (`src/lib/env.ts`)**:
  - Fails fast on startup if required secrets (`NEXTAUTH_SECRET`, 64-hex `ENCRYPTION_KEY`, `DATABASE_URL`) are missing or malformed.

## Secret Hygiene

- **Never commit** `.env`, `.env.local`, `.vercel/`, or local `prisma/dev.db` files.
- Always pass custom `SEED_ADMIN_PASSWORD` and `SEED_STUDENT_PASSWORD` values when running `npm run db:seed` outside disposable local environments.
- Rotate `NEXTAUTH_SECRET` and Google OAuth secrets immediately if exposed. (Note: rotating `ENCRYPTION_KEY` requires re-encrypting existing ciphertext columns.)

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue with exploit details. Contact the institute administrator directly with reproduction steps so it can be patched prior to public disclosure.
