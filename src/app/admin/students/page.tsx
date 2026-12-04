import ImsShell from '@/components/ims/ImsShell';
import StudentsPanel from '@/components/ims/panels/StudentsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminStudentsPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/students');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Students & Family Linking"
      pageSubtitle="Student registration, encrypted PII inspection, batch assignments & sibling parent accounts"
    >
      <StudentsPanel canEdit={actor.role === 'ADMIN'} />
    </ImsShell>
  );
}
