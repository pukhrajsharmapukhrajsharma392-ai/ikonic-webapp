import ImsShell from '@/components/ims/ImsShell';
import AttendancePanel from '@/components/ims/panels/AttendancePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherAttendancePage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/attendance'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Daily Attendance Marking"
      pageSubtitle="Mark Present/Absent/Late for your assigned batches"
    >
      <AttendancePanel role="TEACHER" />
    </ImsShell>
  );
}
