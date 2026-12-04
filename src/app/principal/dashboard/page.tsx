import ImsShell from '@/components/ims/ImsShell';
import OverviewPanel from '@/components/ims/panels/OverviewPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function PrincipalDashboardPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/principal/dashboard');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Principal Institute Governance Dashboard"
      pageSubtitle="Daily institute summary, batch performance, attendance & fee overview"
    >
      <OverviewPanel role={actor.role} />
    </ImsShell>
  );
}
