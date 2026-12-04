import ImsShell from '@/components/ims/ImsShell';
import HomeworkPanel from '@/components/ims/panels/HomeworkPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentHomeworkPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/homework');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Homework & Class Notes"
      pageSubtitle="Submit assignments securely and download private batch study PDFs"
    >
      <HomeworkPanel role="STUDENT" />
    </ImsShell>
  );
}
