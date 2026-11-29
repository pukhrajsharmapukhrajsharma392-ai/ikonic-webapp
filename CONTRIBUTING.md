# Contributing to Ikonic Education

Thank you for helping improve the Ikonic Education web platform!

## Development Workflow

1. Create a feature or fix branch from `main`:
   ```bash
   git checkout -b feat/your-change-name
   ```
2. Keep changes focused and preserve existing design tokens (Primary Navy Blue `#0d2244` / `#163a70`, Black `#111318`, White `#ffffff`) and documentation integrity.
3. Never commit secrets, `.env*` files (except `.env.example`), `.vercel/`, or local SQLite database files.

## Pre-Commit Verification

Before opening a pull request, verify that all checks pass locally:

```bash
npm run db:validate
npm run typecheck
npm run build
```

When modifying API routes or database models:
- Ensure strict Zod input validation on request payloads.
- Preserve RBAC checks in `src/middleware.ts` and server handlers.
- Never leak `youtubeVideoId`, decrypted PII, or raw encrypted blobs on unauthenticated routes.
