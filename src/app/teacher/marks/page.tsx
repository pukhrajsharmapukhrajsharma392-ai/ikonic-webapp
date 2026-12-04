import ImsShell from '@/components/ims/ImsShell';
import TestsReportsPanel from '@/components/ims/panels/TestsReportsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherMarksPage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/marks'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Tests, Marks Entry & PTM Insights"
      pageSubtitle="Create exams, enter batch marks, generate report cards & manage PTM schedule"
    >
      <TestsReportsPanel role="TEACHER" includePtmAndWatchlist />
    </ImsShell>
  );
}
