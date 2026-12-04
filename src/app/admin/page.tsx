import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';

export default async function AdminIndexPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    redirect('/login?callbackUrl=/admin/dashboard');
  }
  if (session.user.role !== 'ADMIN') {
    redirect('/dashboard?error=unauthorized');
  }
  redirect('/admin/dashboard');
}
