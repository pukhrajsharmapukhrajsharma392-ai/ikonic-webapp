import ImsShell from '@/components/ims/ImsShell';
import BatchesPanel from '@/components/ims/panels/BatchesPanel';
import StudentsPanel from '@/components/ims/panels/StudentsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function TeacherBatchesPage() {
  const actor = await requirePortalPageSession(
    ['ADMIN', 'PRINCIPAL', 'TEACHER'],
    '/teacher/batches'
  );
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Assigned Batches, Syllabus & Student Lists"
      pageSubtitle="Track syllabus topics, upload batch class notes & view assigned students"
    >
      <BatchesPanel role="TEACHER" />
      <StudentsPanel canEdit={false} />
    </ImsShell>
  );
}
