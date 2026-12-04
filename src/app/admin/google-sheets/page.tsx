import ImsShell from '@/components/ims/ImsShell';
import GoogleSheetsPanel from '@/components/ims/panels/GoogleSheetsPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminGoogleSheetsPage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/google-sheets');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Google Sheets Administrative Integration"
      pageSubtitle="Multi-worksheet deduplicated sync for Student, Staff, Attendance, Fees & Enquiry records"
    >
      <GoogleSheetsPanel />
    </ImsShell>
  );
}
