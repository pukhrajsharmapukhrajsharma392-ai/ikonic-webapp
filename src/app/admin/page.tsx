import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import AdminDashboardClient from '@/components/portal/AdminDashboardClient';

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/admin');
  }
  if (session.user.role !== 'ADMIN') {
    redirect('/dashboard?error=unauthorized');
  }

  return (
    <AdminDashboardClient
      adminName={session.user.name || 'Rohit Sir'}
      adminEmail={session.user.email || ''}
    />
  );
}
