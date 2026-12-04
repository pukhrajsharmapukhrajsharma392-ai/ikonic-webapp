import ImsShell from '@/components/ims/ImsShell';
import HomeworkPanel from '@/components/ims/panels/HomeworkPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherHomeworkPage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/homework'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Homework & Batch Study Material"
      pageSubtitle="Create assignments, review student submissions & download notes"
    >
      <HomeworkPanel role="TEACHER" />
    </ImsShell>
  );
}
