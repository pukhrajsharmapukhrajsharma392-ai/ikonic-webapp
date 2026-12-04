import ImsShell from '@/components/ims/ImsShell';
import TimetablePanel from '@/components/ims/panels/TimetablePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminTimetablePage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/timetable');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Institute Timetable & Classroom Schedule"
      pageSubtitle="Weekly batch classes, room assignments & active substitute teachers"
    >
      <TimetablePanel role={actor.role} />
    </ImsShell>
  );
}
