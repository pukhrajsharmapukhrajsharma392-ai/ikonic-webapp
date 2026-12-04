import ImsShell from '@/components/ims/ImsShell';
import BatchesPanel from '@/components/ims/panels/BatchesPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminBatchesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/batches');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Batches, Syllabus & Class Notes"
      pageSubtitle="Manage coaching batches, syllabus topic progress & private PDF materials"
    >
      <BatchesPanel role={actor.role} />
    </ImsShell>
  );
}
