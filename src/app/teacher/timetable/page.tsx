import ImsShell from '@/components/ims/ImsShell';
import TimetablePanel from '@/components/ims/panels/TimetablePanel';
import StaffLeavePanel from '@/components/ims/panels/StaffLeavePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherTimetablePage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/timetable'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Teaching Timetable & Leave Applications"
      pageSubtitle="Weekly schedule, cover assignments & personal leave applications"
    >
      <TimetablePanel role="TEACHER" />
      <StaffLeavePanel role="TEACHER" />
    </ImsShell>
  );
}
