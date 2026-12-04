import ImsShell from '@/components/ims/ImsShell';
import AttendancePanel from '@/components/ims/panels/AttendancePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentAttendancePage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/attendance');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="My Attendance Record"
      pageSubtitle="Daily present/absent logs and monthly attendance summary"
    >
      <AttendancePanel role="STUDENT" />
    </ImsShell>
  );
}
