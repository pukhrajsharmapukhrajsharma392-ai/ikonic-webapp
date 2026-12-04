import { getServerSession } from 'next-auth';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, BookOpen, CheckCircle2, Layers } from 'lucide-react';
import PageShell from '@/components/layout/PageShell';
import CourseBuyButton from '@/components/ims/CourseBuyButton';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function CourseDetailPage({
  params,
}: {
  params: { courseId: string };
}) {
  const course = await prisma.course.findFirst({
    where: {
      published: true,
      OR: [{ slug: params.courseId }, { id: params.courseId }],
    },
    include: {
      driveFolder: { select: { id: true } },
      modules: {
        orderBy: { sortOrder: 'asc' },
        include: {
          lessons: {
            where: { isPublished: true },
            orderBy: { sortOrder: 'asc' },
            select: { id: true, title: true, durationLabel: true, summary: true },
          },
        },
      },
      syllabus: {
        orderBy: { sortOrder: 'asc' },
        select: { id: true, unitTitle: true, topicTitle: true, status: true },
      },
      batches: {
        where: { status: { in: ['ACTIVE', 'UPCOMING'] } },
        select: { id: true, name: true, mode: true, scheduleSummary: true, classroom: true },
      },
    },
  });

  if (!course) {
    notFound();
  }

  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session?.user?.id && !session.revoked);

  let isAlreadyActive = session?.user?.role === 'ADMIN';
  if (isLoggedIn && session?.user?.id && !isAlreadyActive) {
    const enr = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: session.user.id, courseId: course.id } },
      select: { status: true },
    });
    isAlreadyActive = enr?.status === 'ACTIVE';
  }

  return (
    <PageShell>
      <section className="px-4 pt-24 sm:pt-28 pb-12 max-w-[1200px] mx-auto space-y-8">
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#dce3f0] text-xs font-semibold text-[#111318] hover:bg-[#f2f5fb]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Courses</span>
        </Link>

        <div className="bg-white rounded-[28px] border border-[#dce3f0] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 h-64 lg:h-auto bg-[#eaf0fa]">
            <img
              src={course.imageUrl}
              alt={course.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#eaf0fa] text-[#163a70] text-xs font-bold">
                {course.category}
              </span>
              {course.tag && course.tag !== course.category && (
                <span className="px-3 py-1 rounded-full bg-[#f4f6fa] text-[#4b5565] text-xs font-semibold">
                  {course.tag}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-[#111318] tracking-tight">
              {course.title}
            </h1>
            <p className="text-sm text-[#4b5565] leading-relaxed">{course.description}</p>

            <div className="pt-2 border-t border-[#dce3f0]">
              <p className="text-xs font-semibold text-[#768294] uppercase tracking-wider">
                Course Fee (Includes Portal & Course Pack Access)
              </p>
              <p className="text-3xl font-bold text-[#163a70] mt-1">
                ₹{course.priceInr.toLocaleString('en-IN')}
              </p>
            </div>

            <CourseBuyButton
              courseId={course.id}
              courseSlug={course.slug}
              courseTitle={course.title}
              priceInr={course.priceInr}
              isLoggedIn={isLoggedIn}
              isAlreadyActive={isAlreadyActive}
              hasDrivePack={Boolean(course.driveFolder)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-[#dce3f0] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#163a70]" />
              <h2 className="text-lg font-bold text-[#111318]">Structured Video Curriculum</h2>
            </div>
            {course.modules.map((mod) => (
              <div key={mod.id} className="rounded-2xl bg-[#f4f6fa] p-4 border border-[#dce3f0]">
                <p className="text-sm font-bold text-[#111318]">{mod.title}</p>
                {mod.description && (
                  <p className="text-xs text-[#4b5565] mt-0.5 mb-3">{mod.description}</p>
                )}
                <ul className="space-y-1.5">
                  {mod.lessons.map((les) => (
                    <li key={les.id} className="text-xs text-[#111318] flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#163a70] shrink-0" />
                      <span className="font-medium">{les.title}</span>
                      <span className="text-[#768294] ml-auto">{les.durationLabel}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-3xl border border-[#dce3f0] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#163a70]" />
              <h2 className="text-lg font-bold text-[#111318]">Active Batches & Syllabus</h2>
            </div>

            {course.batches.length > 0 ? (
              <div className="space-y-3">
                {course.batches.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#eaf0fa]/60 border border-[#dce3f0] p-4"
                  >
                    <p className="text-sm font-bold text-[#163a70]">{b.name}</p>
                    <p className="text-xs text-[#4b5565] mt-1">
                      Mode: <strong>{b.mode}</strong>
                      {b.classroom ? ` · Room: ${b.classroom}` : ''}
                      {b.scheduleSummary ? ` · ${b.scheduleSummary}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#4b5565]">
                Flexible offline Bikaner batches & online classes start weekly. Contact campus or apply via Admission.
              </p>
            )}

            {course.syllabus.length > 0 && (
              <div className="pt-4 border-t border-[#dce3f0]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#768294] mb-2">
                  Key Syllabus Topics
                </p>
                <div className="space-y-1.5">
                  {course.syllabus.map((t) => (
                    <div key={t.id} className="text-xs flex items-center justify-between py-1">
                      <span>
                        <strong>{t.unitTitle}:</strong> {t.topicTitle}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#f4f6fa] text-[10px] font-bold">
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
