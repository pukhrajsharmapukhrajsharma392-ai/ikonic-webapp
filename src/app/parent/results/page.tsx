import ImsShell from '@/components/ims/ImsShell';
import TestsReportsPanel from '@/components/ims/panels/TestsReportsPanel';
import HomeworkPanel from '@/components/ims/panels/HomeworkPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function ParentResultsPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/results');
  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Test Results, Report Cards & Homework"
      pageSubtitle="Child exam scores, printable report cards & homework submission tracking"
    >
      <TestsReportsPanel role="PARENT" includePtmAndWatchlist={false} />
      <HomeworkPanel role="PARENT" />
    </ImsShell>
  );
}
