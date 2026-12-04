import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { getDashboardPathForRole, normalizeRole } from '@/lib/permissions';

export default async function DashboardDispatchPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    redirect('/login?callbackUrl=/dashboard');
  }

  const role = normalizeRole(session.user.role);
  if (role === 'STUDENT' && !session.user.registrationCompleted) {
    redirect('/register-profile');
  }

  const dest = getDashboardPathForRole(role);
  if (searchParams.error) {
    redirect(`${dest}?error=${encodeURIComponent(searchParams.error)}`);
  }
  redirect(dest);
}
