import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from './auth';
import { normalizeRole } from './permissions';
import type { UserRole } from '@/types/next-auth';

export async function requirePortalPageSession(
  allowedRoles: UserRole[],
  callbackPath: string
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }

  const role = normalizeRole(session.user.role);
  if (!allowedRoles.includes(role)) {
    redirect('/dashboard?error=unauthorized');
  }

  if (role === 'STUDENT' && !session.user.registrationCompleted) {
    redirect('/register-profile');
  }

  return {
    userId: session.user.id,
    role,
    name: session.user.name || role,
    email: session.user.email || '',
  };
}
