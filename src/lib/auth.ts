import { PrismaAdapter } from '@next-auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { NextAuthOptions } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { prisma } from './prisma';
import { decryptField } from './crypto';
import { env, getAdminEmailSet } from './env';
import { normalizeRole } from './permissions';
import { verifyTotpCode } from './security';
import { sanitizeCallbackUrl } from './utils';
import type { UserRole } from '@/types/next-auth';

const DB_REVALIDATION_INTERVAL_MS = 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export const ADMIN_SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;
export const TEACHER_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

function getRoleTtlMs(role: UserRole): number | undefined {
  if (role === 'ADMIN' || role === 'PRINCIPAL') return ADMIN_SESSION_MAX_AGE_MS;
  if (role === 'TEACHER') return TEACHER_SESSION_MAX_AGE_MS;
  return undefined;
}

function hashHeaderIp(rawHeaders?: Record<string, string | string[] | undefined>): string {
  const headerVal =
    rawHeaders?.['x-vercel-forwarded-for'] ||
    rawHeaders?.['x-real-ip'] ||
    rawHeaders?.['x-forwarded-for'] ||
    'unknown';
  const ip = Array.isArray(headerVal) ? headerVal[0] : String(headerVal).split(',')[0].trim();
  return crypto.createHmac('sha256', env.NEXTAUTH_SECRET).update(ip || 'unknown').digest('hex');
}

function createRevokedToken(token: JWT): JWT {
  return {
    ...token,
    id: '',
    role: 'STUDENT',
    registrationCompleted: false,
    tokenVersion: -1,
    isActive: false,
    revoked: true,
    adminExpiresAt: undefined,
    roleExpiresAt: undefined,
    lastCheckedAt: Date.now(),
    name: null,
    email: null,
    picture: null,
  };
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  secret: env.NEXTAUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days for STUDENT/PARENT; shorter roleExpiresAt enforced for ADMIN/PRINCIPAL/TEACHER
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    GoogleProvider({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: false,
      profile(profile) {
        const adminEmails = getAdminEmailSet();
        const normalizedEmail = (profile.email ?? '').toLowerCase();
        const emailVerified = Boolean(profile.email_verified);
        const isVerifiedAdmin = adminEmails.has(normalizedEmail) && emailVerified;
        const role: UserRole = isVerifiedAdmin ? 'ADMIN' : 'STUDENT';
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          role,
          registrationCompleted: role === 'ADMIN',
          emailVerified: emailVerified ? new Date() : null,
        };
      },
    }),
    CredentialsProvider({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        totpCode: { label: 'Authenticator Code', type: 'text' },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) {
          return null;
        }

        const headers = (req as { headers?: Record<string, string | string[] | undefined> } | undefined)?.headers;
        const ipHash = hashHeaderIp(headers);
        const ua = typeof headers?.['user-agent'] === 'string' ? headers['user-agent'].slice(0, 240) : null;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash || !user.isActive) {
          await prisma.userSessionLog
            .create({
              data: {
                userId: user?.id ?? null,
                email,
                event: 'LOGIN_FAILED',
                ipHash,
                userAgent: ua,
                isActive: false,
              },
            })
            .catch(() => undefined);
          return null;
        }

        // Enforce lockout if prior failed attempts triggered temporary lock
        if (user.lockedUntil && user.lockedUntil > new Date()) {
          throw new Error('ACCOUNT_LOCKED');
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          const nextAttempts = user.failedLoginCount + 1;
          const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;

          await prisma.$transaction([
            prisma.user.update({
              where: { id: user.id },
              data: {
                failedLoginCount: shouldLock ? 0 : nextAttempts,
                lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null,
              },
            }),
            prisma.userSessionLog.create({
              data: {
                userId: user.id,
                email: user.email,
                event: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
                ipHash,
                userAgent: ua,
                isActive: false,
              },
            }),
          ]);

          if (shouldLock) {
            throw new Error('ACCOUNT_LOCKED');
          }
          return null;
        }

        // Optional TOTP 2FA challenge check when enabled on account
        if (user.twoFactorEnabled && user.twoFactorSecretEnc) {
          const code = credentials?.totpCode?.trim() || '';
          if (!code) {
            throw new Error('TWO_FACTOR_REQUIRED');
          }
          const secretBase32 = decryptField(user.twoFactorSecretEnc);
          if (!verifyTotpCode(secretBase32, code)) {
            await prisma.userSessionLog
              .create({
                data: {
                  userId: user.id,
                  email: user.email,
                  event: 'LOGIN_FAILED',
                  ipHash,
                  userAgent: ua,
                  isActive: false,
                },
              })
              .catch(() => undefined);
            throw new Error('INVALID_TWO_FACTOR');
          }
        }

        await prisma.$transaction([
          prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginCount: 0,
              lockedUntil: null,
              lastLoginAt: new Date(),
            },
          }),
          prisma.userSessionLog.create({
            data: {
              userId: user.id,
              email: user.email,
              event: 'LOGIN_SUCCESS',
              ipHash,
              userAgent: ua,
              isActive: true,
            },
          }),
        ]);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: normalizeRole(user.role),
          registrationCompleted: user.registrationCompleted,
          tokenVersion: user.tokenVersion,
          isActive: user.isActive,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.email) return false;
      const adminEmails = getAdminEmailSet();
      const normalized = user.email.toLowerCase();

      const existingUser = await prisma.user.findUnique({
        where: { email: normalized },
        select: { id: true, isActive: true, lockedUntil: true },
      });

      if (existingUser && !existingUser.isActive) {
        return false;
      }
      if (existingUser?.lockedUntil && existingUser.lockedUntil > new Date()) {
        return false;
      }

      if (adminEmails.has(normalized) && account?.provider === 'google') {
        const emailVerified = Boolean(
          (profile as { email_verified?: boolean } | undefined)?.email_verified
        );
        if (!emailVerified) return false;

        await prisma.user
          .updateMany({
            where: { email: normalized, isActive: true },
            data: {
              role: 'ADMIN',
              registrationCompleted: true,
              emailVerified: new Date(),
              lastLoginAt: new Date(),
            },
          })
          .catch(() => undefined);
      } else if (existingUser && account?.provider === 'google') {
        await prisma.user
          .update({
            where: { id: existingUser.id },
            data: { lastLoginAt: new Date() },
          })
          .catch(() => undefined);
      }

      return true;
    },
    async jwt({ token, user, trigger }) {
      const now = Date.now();

      if (token.revoked) {
        return createRevokedToken(token);
      }

      if (user) {
        if (user.isActive === false) {
          return createRevokedToken(token);
        }
        const role = normalizeRole(user.role);
        const ttlMs = getRoleTtlMs(role);
        token.id = user.id;
        token.role = role;
        token.registrationCompleted = Boolean(user.registrationCompleted);
        token.tokenVersion = typeof user.tokenVersion === 'number' ? user.tokenVersion : 1;
        token.isActive = true;
        token.revoked = false;
        token.roleExpiresAt = ttlMs ? now + ttlMs : undefined;
        token.adminExpiresAt =
          role === 'ADMIN' || role === 'PRINCIPAL' ? now + ADMIN_SESSION_MAX_AGE_MS : undefined;
      }

      if (!token.id) {
        return createRevokedToken(token);
      }

      if (token.roleExpiresAt && now > token.roleExpiresAt) {
        return createRevokedToken(token);
      }

      if (
        (token.role === 'ADMIN' || token.role === 'PRINCIPAL') &&
        (!token.adminExpiresAt || now > token.adminExpiresAt)
      ) {
        return createRevokedToken(token);
      }

      const needsRevalidation =
        Boolean(user) ||
        trigger === 'update' ||
        !token.lastCheckedAt ||
        now - token.lastCheckedAt >= DB_REVALIDATION_INTERVAL_MS;

      if (needsRevalidation) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: {
            role: true,
            registrationCompleted: true,
            name: true,
            tokenVersion: true,
            isActive: true,
            lockedUntil: true,
          },
        });

        if (!dbUser || !dbUser.isActive || (dbUser.lockedUntil && dbUser.lockedUntil > new Date())) {
          return createRevokedToken(token);
        }

        if (user) {
          token.tokenVersion = dbUser.tokenVersion;
        } else if (token.tokenVersion !== dbUser.tokenVersion) {
          return createRevokedToken(token);
        }

        const nextRole = normalizeRole(dbUser.role);
        if (nextRole !== token.role) {
          token.role = nextRole;
          const ttlMs = getRoleTtlMs(nextRole);
          token.roleExpiresAt = ttlMs ? now + ttlMs : undefined;
          token.adminExpiresAt =
            nextRole === 'ADMIN' || nextRole === 'PRINCIPAL'
              ? now + ADMIN_SESSION_MAX_AGE_MS
              : undefined;
        }

        if (
          (token.role === 'ADMIN' || token.role === 'PRINCIPAL') &&
          (!token.adminExpiresAt || now > token.adminExpiresAt)
        ) {
          return createRevokedToken(token);
        }

        token.isActive = dbUser.isActive;
        token.registrationCompleted = dbUser.registrationCompleted;
        token.lastCheckedAt = now;
        if (dbUser.name) token.name = dbUser.name;
      }

      return token;
    },
    async session({ session, token }) {
      const now = Date.now();
      const isRoleExpired =
        (token.roleExpiresAt !== undefined && now > token.roleExpiresAt) ||
        ((token.role === 'ADMIN' || token.role === 'PRINCIPAL') &&
          (!token.adminExpiresAt || now > token.adminExpiresAt));

      if (token.revoked || token.isActive === false || !token.id || isRoleExpired) {
        session.revoked = true;
        if (session.user) {
          session.user.id = '';
          session.user.role = 'STUDENT';
          session.user.registrationCompleted = false;
          session.user.name = null;
          session.user.email = null;
          session.user.image = null;
        }
        return session;
      }

      session.revoked = false;
      const effectiveExp = token.roleExpiresAt ?? token.adminExpiresAt;
      if (effectiveExp) {
        session.expires = new Date(effectiveExp).toISOString();
      }

      if (session.user) {
        session.user.id = token.id;
        session.user.role = normalizeRole(token.role);
        session.user.registrationCompleted = token.registrationCompleted;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith('/')) {
        return `${baseUrl}${sanitizeCallbackUrl(url)}`;
      }
      try {
        const target = new URL(url);
        if (target.origin === baseUrl) {
          return url;
        }
      } catch {
        // Malformed URL falls back below
      }
      return `${baseUrl}/dashboard`;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.email) return;
      const emailVerified = Boolean(
        (user as { emailVerified?: Date | null }).emailVerified
      );
      if (!emailVerified) return;

      const adminEmails = getAdminEmailSet();
      if (adminEmails.has(user.email.toLowerCase())) {
        await prisma.user.update({
          where: { id: user.id },
          data: { role: 'ADMIN', registrationCompleted: true },
        });
      }
    },
  },
};
