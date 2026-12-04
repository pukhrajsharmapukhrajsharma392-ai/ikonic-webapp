import type { DefaultSession, DefaultUser } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';

export type UserRole = 'ADMIN' | 'PRINCIPAL' | 'TEACHER' | 'STUDENT' | 'PARENT';

declare module 'next-auth' {
  interface Session {
    revoked?: boolean;
    user: {
      id: string;
      role: UserRole;
      registrationCompleted: boolean;
    } & DefaultSession['user'];
  }

  interface User extends DefaultUser {
    role: UserRole;
    registrationCompleted: boolean;
    tokenVersion?: number;
    isActive?: boolean;
    emailVerified?: Date | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    role: UserRole;
    registrationCompleted: boolean;
    tokenVersion: number;
    isActive: boolean;
    revoked?: boolean;
    lastCheckedAt?: number;
    roleExpiresAt?: number;
    adminExpiresAt?: number;
  }
}
