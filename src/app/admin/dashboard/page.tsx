import ImsShell from '@/components/ims/ImsShell';
import OverviewPanel from '@/components/ims/panels/OverviewPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/dashboard');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Institute Overview Dashboard"
      pageSubtitle="Ikonic Education IMS · Live operational metrics & daily summary"
    >
      <OverviewPanel role={actor.role} />
    </ImsShell>
  );
}
