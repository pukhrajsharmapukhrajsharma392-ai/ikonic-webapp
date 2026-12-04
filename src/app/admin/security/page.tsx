import ImsShell from '@/components/ims/ImsShell';
import SecurityConsolePanel from '@/components/ims/panels/SecurityConsolePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminSecurityPage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/security');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Enterprise Security Console & Audit Logs"
      pageSubtitle="Session revocation, account lockouts, failed logins, audit trail & role permissions"
    >
      <SecurityConsolePanel />
    </ImsShell>
  );
}
