import Link from 'next/link';
import { BookOpen, ArrowRight, HardDrive, Layers } from 'lucide-react';
import PageShell from '@/components/layout/PageShell';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function CoursesCatalogPage() {
  const courses = await prisma.course.findMany({
    where: { published: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      driveFolder: { select: { id: true } },
      modules: {
        select: {
          lessons: { where: { isPublished: true }, select: { id: true } },
        },
      },
      _count: { select: { batches: true, syllabus: true } },
    },
  });

  return (
    <PageShell>
      <section className="px-4 pt-24 sm:pt-28 pb-12 max-w-[1400px] mx-auto">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#163a70]">
              Academic Programs & Digital Course Packs
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#111318] tracking-tight mt-1">
              Courses at Ikonic Education
            </h1>
            <p className="text-sm text-[#4b5565] mt-2 max-w-2xl">
              Explore School (11th & 12th Commerce & Arts), Higher Education (BBA, BE, CA), and Subject Masterclasses in Bikaner & Online with automated Google Drive study packs.
            </p>
          </div>
          <Link
            href="/admission"
            className="px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold"
          >
            Apply for Offline Admission
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const lessonCount = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
            return (
              <div
                key={course.id}
                className="bg-white rounded-[24px] border border-[#dce3f0] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="h-44 overflow-hidden bg-[#eaf0fa] relative">
                    <img
                      src={course.imageUrl}
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 text-[#163a70] text-[11px] font-bold">
                      {course.category}
                    </span>
                    <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#163a70] text-white text-xs font-bold">
                      ₹{course.priceInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-6">
                    <h2 className="text-lg font-bold text-[#111318] mb-2">{course.title}</h2>
                    <p className="text-xs text-[#4b5565] leading-relaxed mb-4 line-clamp-3">
                      {course.description}
                    </p>
                    <div className="flex flex-wrap gap-2 text-[11px] text-[#4b5565]">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f2f5fb]">
                        <BookOpen className="w-3 h-3 text-[#163a70]" />
                        {lessonCount} lessons
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f2f5fb]">
                        <Layers className="w-3 h-3 text-[#163a70]" />
                        {course._count.batches} batches
                      </span>
                      {course.driveFolder && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                          <HardDrive className="w-3 h-3" />
                          Drive Pack
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="px-6 pb-6">
                  <Link
                    href={`/courses/${course.slug}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#111318] hover:bg-[#163a70] text-white text-xs font-bold transition-colors"
                  >
                    <span>View Syllabus & Enroll</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </PageShell>
  );
}
