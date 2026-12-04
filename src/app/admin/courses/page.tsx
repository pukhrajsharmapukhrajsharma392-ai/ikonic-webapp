import ImsShell from '@/components/ims/ImsShell';
import CoursePricingManager from '@/components/ims/panels/CoursePricingManager';
import AdminDashboardClient from '@/components/portal/AdminDashboardClient';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function AdminCoursesPage() {
  const actor = await requirePortalPageSession(['ADMIN'], '/admin/courses');
  return (
    <ImsShell
      role={actor.role}
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Courses, Pricing & Unlisted Video Studio"
      pageSubtitle="Configure course fees for Cashfree Checkout and manage encrypted YouTube lesson links"
    >
      <CoursePricingManager />
      <div className="rounded-3xl overflow-hidden border border-[#dce3f0] dark:border-slate-800">
        <AdminDashboardClient adminName={actor.name} adminEmail={actor.email} />
      </div>
    </ImsShell>
  );
}
