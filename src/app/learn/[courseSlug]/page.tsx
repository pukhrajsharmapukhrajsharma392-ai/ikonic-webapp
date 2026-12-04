import { getServerSession } from 'next-auth';
import { notFound, redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sanitizeCallbackUrl } from '@/lib/utils';
import CoursePlayerClient from '@/components/portal/CoursePlayerClient';

export default async function LearnCoursePage({
  params,
}: {
  params: { courseSlug: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    const safeNext = sanitizeCallbackUrl(`/learn/${encodeURIComponent(params.courseSlug)}`);
    redirect(`/login?callbackUrl=${encodeURIComponent(safeNext)}`);
  }
  if (session.user.role !== 'ADMIN' && !session.user.registrationCompleted) {
    redirect('/register-profile');
  }

  const course = await prisma.course.findUnique({
    where: { slug: params.courseSlug, published: true },
    include: {
      modules: {
        orderBy: { sortOrder: 'asc' },
        include: {
          lessons: {
            where: { isPublished: true },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              title: true,
              summary: true,
              durationLabel: true,
            },
          },
        },
      },
    },
  });

  if (!course) {
    notFound();
  }

  // Ensure student has an ACTIVE enrollment before granting video access
  let isEnrolled = session.user.role === 'ADMIN';
  let enrollmentStatus = isEnrolled ? 'ACTIVE' : 'NONE';
  if (!isEnrolled) {
    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: session.user.id,
          courseId: course.id,
        },
      },
    });
    enrollmentStatus = existingEnrollment?.status ?? 'NONE';
    isEnrolled = existingEnrollment?.status === 'ACTIVE';
  }

  const progressRecords = await prisma.lessonProgress.findMany({
    where: { userId: session.user.id },
  });

  const completedLessonIds = progressRecords
    .filter((p) => p.completed)
    .map((p) => p.lessonId);

  return (
    <CoursePlayerClient
      course={{
        id: course.id,
        slug: course.slug,
        title: course.title,
        category: course.category,
        description: course.description,
        modules: course.modules,
      }}
      isEnrolled={isEnrolled}
      enrollmentStatus={enrollmentStatus}
      initialCompletedIds={completedLessonIds}
      isAdmin={session.user.role === 'ADMIN'}
    />
  );
}
