import ImsShell from '@/components/ims/ImsShell';
import FeesPanel from '@/components/ims/panels/FeesPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminFeesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/fees');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Fees, Payments & Pending Reminders"
      pageSubtitle="Assign student fee records, collect manual/online payments & process refunds"
    >
      <FeesPanel role={actor.role} />
    </ImsShell>
  );
}
