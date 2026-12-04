import ImsShell from '@/components/ims/ImsShell';
import FeesPanel from '@/components/ims/panels/FeesPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function ParentFeesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/fees');
  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Child Fee Status & Online Payment"
      pageSubtitle="Pending dues, verified payment receipts & Cashfree fee settlement"
    >
      <FeesPanel role="PARENT" />
    </ImsShell>
  );
}
