import ImsShell from '@/components/ims/ImsShell';
import GoogleDrivePanel from '@/components/ims/panels/GoogleDrivePanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminGoogleDrivePage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/google-drive');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Google Drive Automatic Course Access"
      pageSubtitle="Connect Google Workspace, map private course folders & manage automated buyer permissions"
    >
      <GoogleDrivePanel />
    </ImsShell>
  );
}
