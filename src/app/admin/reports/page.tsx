import ImsShell from '@/components/ims/ImsShell';
import TestsReportsPanel from '@/components/ims/panels/TestsReportsPanel';
import HomeworkPanel from '@/components/ims/panels/HomeworkPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/reports');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Academic Reports, Homework, PTM & Watchlist"
      pageSubtitle="Tests, marks entry, printable report cards, PTM scheduling & student attention watchlist"
    >
      <TestsReportsPanel role={actor.role} includePtmAndWatchlist />
      <HomeworkPanel role={actor.role} />
    </ImsShell>
  );
}
