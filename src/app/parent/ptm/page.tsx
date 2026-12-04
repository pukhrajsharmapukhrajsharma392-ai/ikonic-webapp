import ImsShell from '@/components/ims/ImsShell';
import TestsReportsPanel from '@/components/ims/panels/TestsReportsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function ParentPtmPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/ptm');
  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="PTM Scheduling & Faculty Insights"
      pageSubtitle="Book individual parent-teacher meetings and review PTM notes"
    >
      <TestsReportsPanel role="PARENT" includePtmAndWatchlist />
    </ImsShell>
  );
}
