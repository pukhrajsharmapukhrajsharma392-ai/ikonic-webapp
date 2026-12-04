import ImsShell from '@/components/ims/ImsShell';
import AttendancePanel from '@/components/ims/panels/AttendancePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function ParentAttendancePage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/attendance');
  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Child Attendance Records"
      pageSubtitle="Monthly attendance percentages and daily logs for your linked children"
    >
      <AttendancePanel role="PARENT" />
    </ImsShell>
  );
}
