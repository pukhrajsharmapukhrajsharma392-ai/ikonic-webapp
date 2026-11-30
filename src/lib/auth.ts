import { PrismaAdapter } from '@next-auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { prisma } from './prisma';
import { env, getAdminEmailSet } from './env';
import { sanitizeCallbackUrl } from './utils';
import type { UserRole } from '@/types/next-auth';

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  secret: env.NEXTAUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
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
        const isVerifiedAdmin =
          adminEmails.has(normalizedEmail) && Boolean(profile.email_verified);
        const role: UserRole = isVerifiedAdmin ? 'ADMIN' : 'STUDENT';
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          role,
          registrationCompleted: role === 'ADMIN',
        };
      },
    }),
    CredentialsProvider({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: (user.role === 'ADMIN' ? 'ADMIN' : 'STUDENT') as UserRole,
          registrationCompleted: user.registrationCompleted,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.email) return false;
      const adminEmails = getAdminEmailSet();
      const normalized = user.email.toLowerCase();

      if (adminEmails.has(normalized) && account?.provider === 'google') {
        const emailVerified = Boolean(
          (profile as { email_verified?: boolean } | undefined)?.email_verified
        );
        if (!emailVerified) return false;

        // Ensure verified OAuth admin email retains ADMIN privileges in DB
        await prisma.user
          .updateMany({
            where: { email: normalized },
            data: { role: 'ADMIN', registrationCompleted: true },
          })
          .catch(() => undefined);
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.registrationCompleted = user.registrationCompleted;
      }

      // Sync latest role and profile status from DB on sign-in or session update
      if (token.id && (user || trigger === 'update')) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, registrationCompleted: true, name: true },
        });
        if (dbUser) {
          token.role = (dbUser.role === 'ADMIN' ? 'ADMIN' : 'STUDENT') as UserRole;
          token.registrationCompleted = dbUser.registrationCompleted;
          if (dbUser.name) token.name = dbUser.name;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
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
        // Malformed redirect URL falls back below
      }
      return `${baseUrl}/dashboard`;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.email) return;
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
