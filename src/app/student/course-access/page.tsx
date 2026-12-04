import { Suspense } from 'react';
import ImsShell from '@/components/ims/ImsShell';
import StudentCourseAccessPanel from '@/components/ims/panels/StudentCourseAccessPanel';
import { requirePortalPageSession } from '@/lib/page-auth';

export const dynamic = 'force-dynamic';

export default async function StudentCourseAccessPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/course-access');
  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Purchased Courses & Google Drive Access"
      pageSubtitle="Verified course packs & private Google Drive material folders"
    >
      <Suspense fallback={<div className="text-xs text-[#768294]">Loading course access...</div>}>
        <StudentCourseAccessPanel />
      </Suspense>
    </ImsShell>
  );
}
