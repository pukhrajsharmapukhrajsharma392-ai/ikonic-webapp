import ImsShell from '@/components/ims/ImsShell';
import OverviewPanel from '@/components/ims/panels/OverviewPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function ParentDashboardPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/dashboard');
  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Parent & Guardian Portal"
      pageSubtitle="Linked children academic progress, attendance, fees & upcoming PTMs"
    >
      <OverviewPanel role="PARENT" />
    </ImsShell>
  );
}
