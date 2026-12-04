import ImsShell from '@/components/ims/ImsShell';
import SecurityProfilePanel from '@/components/ims/panels/SecurityProfilePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentProfilePage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/profile');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Student Profile & Account Security"
      pageSubtitle="Manage encrypted profile, email verification, password reset & 2FA authenticator"
    >
      <SecurityProfilePanel email={actor.email} />
    </ImsShell>
  );
}
