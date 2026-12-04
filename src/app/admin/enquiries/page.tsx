import ImsShell from '@/components/ims/ImsShell';
import EnquiriesPanel from '@/components/ims/panels/EnquiriesPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminEnquiriesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/enquiries');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Admission Enquiries & Call Queue"
      pageSubtitle="Walk-in enquiries, website leads, call follow-ups & Google Sheets sync"
    >
      <EnquiriesPanel role={actor.role} />
    </ImsShell>
  );
}
