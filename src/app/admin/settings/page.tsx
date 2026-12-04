import ImsShell from '@/components/ims/ImsShell';
import SecurityProfilePanel from '@/components/ims/panels/SecurityProfilePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/settings');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Institute Settings & Personal 2FA"
      pageSubtitle="Configure TOTP two-factor authentication, email verification & password recovery"
    >
      <SecurityProfilePanel email={actor.email} />
    </ImsShell>
  );
}
