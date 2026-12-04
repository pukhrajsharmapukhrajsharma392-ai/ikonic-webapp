import ImsShell from '@/components/ims/ImsShell';
import OverviewPanel from '@/components/ims/panels/OverviewPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherDashboardPage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/dashboard'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Faculty Teaching Dashboard"
      pageSubtitle="Assigned batches, daily schedule, homework reviews & announcements"
    >
      <OverviewPanel role="TEACHER" />
    </ImsShell>
  );
}
