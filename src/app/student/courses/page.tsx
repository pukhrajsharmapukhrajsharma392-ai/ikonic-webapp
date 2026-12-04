import Link from 'next/link';
import { PlayCircle } from 'lucide-react';
import ImsShell from '@/components/ims/ImsShell';
import CourseBuyButton from '@/components/ims/CourseBuyButton';
import { PanelCard, StatusBadge } from '@/components/ims/ImsPrimitives';
import { requirePortalPageSession } from '@/lib/page-auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function StudentCoursesPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'STUDENT'], '/student/courses');

  const [courses, enrollments] = await Promise.all([
    prisma.course.findMany({
      where: { published: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        driveFolder: { select: { id: true } },
        modules: {
          include: { lessons: { where: { isPublished: true }, select: { id: true } } },
        },
      },
    }),
    prisma.enrollment.findMany({
      where: { userId: actor.userId },
      select: { courseId: true, status: true },
    }),
  ]);

  const statusMap = new Map(enrollments.map((e) => [e.courseId, e.status]));

  return (
    <ImsShell
      role="STUDENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="My Courses & Enrollment Store"
      pageSubtitle="Launch enrolled video classes or purchase digital course packs with instant Google Drive access"
    >
      <PanelCard title="Enrolled & Available Courses">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {courses.map((course) => {
            const lessonCount = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
            const st = actor.role === 'ADMIN' ? 'ACTIVE' : statusMap.get(course.id) ?? null;
            const isActive = st === 'ACTIVE';

            return (
              <div
                key={course.id}
                className="rounded-2xl border border-[#dce3f0] dark:border-slate-800 bg-[#f4f6fa] dark:bg-slate-800/60 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#163a70] dark:text-blue-400">
                      {course.category}
                    </span>
                    {st && <StatusBadge status={st} />}
                  </div>
                  <h3 className="text-base font-bold">{course.title}</h3>
                  <p className="text-xs text-[#4b5565] dark:text-slate-400 line-clamp-3">
                    {course.description}
                  </p>
                  <p className="text-xs font-mono font-bold pt-1">
                    ₹{course.priceInr.toLocaleString('en-IN')} · {lessonCount} lessons
                  </p>
                </div>

                {isActive ? (
                  <Link
                    href={`/learn/${course.slug}`}
                    className="w-full py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Watch Video Classes
                  </Link>
                ) : (
                  <CourseBuyButton
                    courseId={course.id}
                    courseSlug={course.slug}
                    courseTitle={course.title}
                    priceInr={course.priceInr}
                    isLoggedIn
                    isAlreadyActive={false}
                    hasDrivePack={Boolean(course.driveFolder)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </PanelCard>
    </ImsShell>
  );
}
