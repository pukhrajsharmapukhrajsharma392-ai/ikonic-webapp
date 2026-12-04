import ImsShell from '@/components/ims/ImsShell';
import OverviewPanel from '@/components/ims/panels/OverviewPanel';
import TimetablePanel from '@/components/ims/panels/TimetablePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/dashboard');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Student Learning Dashboard"
      pageSubtitle="Attendance overview, today's classes, fees & announcements"
    >
      <OverviewPanel role="STUDENT" />
      <TimetablePanel role="STUDENT" />
    </ImsShell>
  );
}
