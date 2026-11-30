# Ikonic Education

Full-stack academic coaching platform, marketing website, and protected student learning portal for **Ikonic Education** (Est. 2016 — JNV Colony, Bikaner, Rajasthan).

**Live Production:** https://ikonic-education.vercel.app

---

## Overview

Ikonic Education combines a 4-page responsive website with a role-based student & administrator learning portal:

- **Home (`/`)**: Impactful campus hero showcase (`Hero`), interactive `01–04` institute pillars, scrolling highlights marquee (`HighlightsMarquee`), verified snapshot & key offering spotlight (`HomeOverview`), why-choose-us grid (`WhyChooseUs`), and closing CTA (`FinalCTA`).
- **About (`/about`)**: Institutional story since 2016, Director highlight (`Rohit Sir`), Vision & Mission statements (`AboutDetails`), full 5-member faculty directory (`Teachers` including `Praveen Sir` for IP & CS and `Neha Ma’am` for English), and `StudentLife` showcase.
- **Services (`/services`)**: Offline Bikaner classroom & online learning delivery pillars (`ServicesDetails`), 3-step admission flow, interactive filterable catalog across all 9 academic courses (`Courses`), and Parent/Student FAQ (`FAQ`).
- **Contact (`/contact`)**: Campus details (`House No. 1st E 165, Near PNB Bank, JNV Colony, Bikaner`), Google Maps/Phone/WhatsApp channels (`ContactChannels`), and validated interactive enquiry form (`POST /api/contact`) supporting `?course=` prefill and WhatsApp handoff.
- **Authentication & Onboarding (`/login`, `/register-profile`)**: NextAuth.js v4 session management supporting Google OAuth 2.0 and Email/Password credentials (`bcryptjs`), followed by mandatory student profile completion before accessing enrolled lessons.
- **Protected Student Portal (`/dashboard`, `/learn/[courseSlug]`)**: Course enrollment, module/lesson navigation, progress tracking, and a controlled YouTube IFrame API lesson player (`SecureVideoPlayer`) backed by gated API responses.
- **Admin Dashboard (`/admin`)**: Role-restricted workspace (`ADMIN`) for managing courses, modules, lessons, and unlisted YouTube video URLs.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 14 (App Router), React 18, TypeScript 5 |
| Styling & Motion | Tailwind CSS 3, Framer Motion, Lucide Icons |
| Database & ORM | PostgreSQL (Neon), Prisma ORM (`@prisma/client` / `prisma`) |
| Authentication | NextAuth.js v4 (`@next-auth/prisma-adapter`, Google OAuth + Credentials) |
| Validation & Security | Zod (`src/lib/env.ts`), AES-256-GCM (`node:crypto`), strict CORS & sliding-window rate limiting |
| Hosting | Vercel (Serverless Functions + Edge Middleware + Static Assets) |

---

## Academic Programs Supported

- **11th & 12th School (Offline & Online)**: 11th & 12th Commerce, 11th & 12th Arts
- **Higher Education & Professional**: BBA Coaching & Support, BE Academic Coaching, CA Preparation Support
- **Core Subjects**: Commerce, Accounts, English (Neha Ma’am), IP & CS — Informatics Practices & Computer Science (Praveen Sir)

---

## Security & Architecture Highlights

- **Middleware RBAC (`src/middleware.ts`)**:
  - Enforces strict CORS on `/api/*`, returning `403` for disallowed cross-origin requests.
  - Returns `401` JSON for unauthenticated requests to protected API routes (`/api/admin/*`, `/api/lessons/*`, `/api/profile`, `/api/enrollments`).
  - Redirects unauthenticated page requests to `/login` and restricts `/admin` & `/api/admin/*` strictly to `ADMIN` sessions.
  - Enforces profile completion (`registrationCompleted`) before `/dashboard` or `/learn/*` access.
- **Encryption at Rest (`src/lib/crypto.ts`)**: Encrypts sensitive student PII (`phoneEncrypted`, `addressEncrypted`, `guardianNameEncrypted` in `StudentProfile`) and private lesson links (`unlistedUrlEncrypted` in `VideoLink`) using **AES-256-GCM** (`v1:<iv>:<authTag>:<ciphertext>`).
- **Boot-Time Env Validation (`src/lib/env.ts`)**: Validates required environment variables, 32+ character NextAuth secret, and 64-hex-character `ENCRYPTION_KEY` using Zod.
- **API Rate Limiting (`src/lib/rate-limit.ts`)**: Per-bucket sliding-window IP limiter emitting standard `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` headers.
- **Unlisted Video Gating**: Public course listing (`GET /api/courses`) omits `youtubeVideoId`; video IDs are only returned through enrolled/authenticated lesson routes (`GET /api/lessons/[lessonId]`).

---

## Project Structure

```text
.
├── .github/
│   ├── workflows/ci.yml          # GitHub Actions CI: Prisma, tsc, Next.js build
│   └── PULL_REQUEST_TEMPLATE.md
├── prisma/
│   ├── schema.prisma             # PostgreSQL relational schema
│   └── seed.ts                   # Courses, modules, lessons, and initial accounts
├── public/images/                # Served brand, campus, and faculty assets
└── src/
    ├── app/
    │   ├── api/                  # Route Handlers (auth, courses, contact, lessons, enrollments, profile, admin)
    │   ├── about/page.tsx        # About page (vision, mission, faculty, student life)
    │   ├── admin/                # Admin Dashboard page
    │   ├── contact/page.tsx      # Contact & Admissions enquiry page
    │   ├── dashboard/            # Student Dashboard page
    │   ├── learn/[courseSlug]/   # Protected Course & YouTube IFrame Player
    │   ├── login/                # Sign-in / Sign-up portal
    │   ├── register-profile/     # Mandatory encrypted student profile setup
    │   ├── services/page.tsx     # Services, 9-course filter catalog, and FAQs
    │   ├── layout.tsx            # Root typography, metadata, and session provider
    │   ├── page.tsx              # Public Home landing page
    │   ├── robots.ts             # Search crawler policy
    │   └── sitemap.ts            # Public route sitemap
    ├── components/
    │   ├── layout/PageShell.tsx  # Shared Header, animated main container & Footer wrapper
    │   ├── motion/               # Framer Motion animation primitives
    │   ├── portal/               # AuthForm, AdminDashboard, CoursePlayer, SecureVideoPlayer
    │   ├── providers/            # NextAuth SessionProvider wrapper
    │   ├── sections/             # Dedicated Home, About, Services & Contact page modules
    │   ├── ui/                   # Reusable ActionButton, PageBanner & SectionHeader primitives
    │   └── *.jsx / *.tsx         # Core landing & marketing sections (Header, Footer, Hero, Courses, etc.)
    ├── data/content.js           # Institute copy, courses catalog, faculty & FAQ data
    ├── lib/                      # auth, cors, crypto, env, prisma, rate-limit, youtube helpers
    ├── middleware.ts             # Global RBAC, session & CORS enforcement
    └── types/next-auth.d.ts      # Extended NextAuth JWT/Session types
```

---

## Database Models (`prisma/schema.prisma`)

- Auth models: `User`, `Account`, `Session`, `VerificationToken`
- Student profile: `StudentProfile` (AES-256-GCM encrypted phone, address, guardian name + target program & study mode)
- Learning catalog: `Course` → `Module` → `Lesson` → `VideoLink`
- Learning state: `Enrollment`, `LessonProgress`

---

## API Routes

| Endpoint | Methods | Access | Purpose |
| --- | --- | --- | --- |
| `/api/courses` | `GET` | Public | Lists published courses & module counts without exposing video IDs |
| `/api/contact` | `POST` | Public | Validates and records student/parent admissions enquiries with rate limiting |
| `/api/register` | `POST` | Public | Registers a new student user with hashed password |
| `/api/auth/[...nextauth]` | `GET`, `POST` | Public | NextAuth Google OAuth & Credentials handlers |
| `/api/profile` | `GET`, `PUT` | Authenticated | Reads/updates encrypted student profile fields |
| `/api/enrollments` | `POST` | Authenticated | Enrolls student in a published course |
| `/api/lessons/[lessonId]` | `GET`, `PATCH` | Enrolled / Admin | Fetches gated YouTube video ID & saves lesson watch progress |
| `/api/admin/courses` | `GET`, `POST` | Admin | Fetches course/lesson hierarchy and creates courses/modules/lessons |
| `/api/admin/video-links` | `PUT` | Admin | Updates encrypted unlisted YouTube links per lesson |

---

## Local Development Setup

### 1. Prerequisites

- Node.js 20+ (CI uses Node 22) and npm
- PostgreSQL database (local PostgreSQL or [Neon](https://neon.tech))

### 2. Install & Configure Environment

```bash
npm install
cp .env.example .env
```

Generate cryptographic keys for `NEXTAUTH_SECRET` and `ENCRYPTION_KEY` (must be 64 hex characters / 32 bytes):

```bash
openssl rand -hex 32
```

Populate `.env` (or `.env.local`) with your `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `ADMIN_EMAILS`, and Google OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).

> **Note:** `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` may remain as `REPLACE_WITH_YOUR_GOOGLE_CLIENT_ID` / `REPLACE_WITH_YOUR_GOOGLE_CLIENT_SECRET` during local development if you only want Email/Password authentication active.

### 3. Push Schema & Seed Database

```bash
npm run db:push
SEED_ADMIN_PASSWORD="your-strong-admin-password" SEED_STUDENT_PASSWORD="your-student-password" npm run db:seed
```

### 4. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server on port `3000` |
| `npm run build` | Generate Prisma Client and create production Next.js build |
| `npm run start` | Run production Next.js server on port `3000` |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run db:validate` | Validate `prisma/schema.prisma` |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:push` | Push Prisma schema changes to the database |
| `npm run db:seed` | Seed initial courses, modules, lessons, and starter accounts |

---

## Deploying to Vercel

1. Connect your PostgreSQL / Neon integration (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`).
2. Configure Production Environment Variables in Vercel (`NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `ADMIN_EMAILS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).
3. Ensure `ENCRYPTION_KEY` in Vercel Production matches the key used when seeding encrypted records.
4. Set the Vercel project **Framework Preset** to **Next.js**.
5. In Google Cloud Console, add `https://<your-domain>/api/auth/callback/google` as an authorized redirect URI when enabling Google OAuth.
6. Deploy with `vercel --prod`.

---

## Contributing & Security

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening pull requests.
- Review [SECURITY.md](./SECURITY.md) for data protection guarantees and reporting security issues.
