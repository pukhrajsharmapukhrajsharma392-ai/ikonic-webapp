import ImsShell from '@/components/ims/ImsShell';
import TestsReportsPanel from '@/components/ims/panels/TestsReportsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentResultsPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/results');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Test Results & Printable Report Cards"
      pageSubtitle="View assessment scores and print verified academic report cards"
    >
      <TestsReportsPanel role="STUDENT" includePtmAndWatchlist={false} />
    </ImsShell>
  );
}
