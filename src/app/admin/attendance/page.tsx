import ImsShell from '@/components/ims/ImsShell';
import AttendancePanel from '@/components/ims/panels/AttendancePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminAttendancePage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/attendance');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Institute Attendance Management"
      pageSubtitle="Mark daily attendance, track absentees & inspect monthly reports"
    >
      <AttendancePanel role={actor.role} />
    </ImsShell>
  );
}
