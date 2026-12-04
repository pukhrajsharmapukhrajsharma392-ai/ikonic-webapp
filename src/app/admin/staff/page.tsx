import ImsShell from '@/components/ims/ImsShell';
import StaffLeavePanel from '@/components/ims/panels/StaffLeavePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminStaffPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PRINCIPAL'], '/admin/staff');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Staff, Leave & Substitute Teachers"
      pageSubtitle="Faculty onboarding, leave approvals & timetable substitute management"
    >
      <StaffLeavePanel role={actor.role} />
    </ImsShell>
  );
}
