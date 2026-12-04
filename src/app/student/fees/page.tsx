import ImsShell from '@/components/ims/ImsShell';
import FeesPanel from '@/components/ims/panels/FeesPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentFeesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/fees');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Fee Status & Online Payments"
      pageSubtitle="Pending invoices, verified receipts & Cashfree online checkout"
    >
      <FeesPanel role="STUDENT" />
    </ImsShell>
  );
}
