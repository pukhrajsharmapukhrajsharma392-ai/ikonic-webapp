import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { decryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import DashboardClient from '@/components/portal/DashboardClient';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard');
  }
  if (session.user.role !== 'ADMIN' && !session.user.registrationCompleted) {
    redirect('/register-profile');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      studentProfile: true,
      enrollments: {
        where: { course: { published: true } },
        include: {
          course: {
            include: {
              modules: {
                include: {
                  lessons: { where: { isPublished: true }, select: { id: true } },
                },
              },
            },
          },
        },
      },
      lessonProgress: { where: { completed: true }, select: { lessonId: true } },
    },
  });

  if (!user) {
    redirect('/login');
  }

  const allCourses = await prisma.course.findMany({
    where: { published: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      title: true,
      category: true,
      tag: true,
      description: true,
      modules: {
        select: {
          lessons: { where: { isPublished: true }, select: { id: true } },
        },
      },
    },
  });

  const completedSet = new Set(user.lessonProgress.map((p) => p.lessonId));
  const activeEnrollments = user.enrollments.filter((e) => e.status === 'ACTIVE');
  const activeIds = new Set(activeEnrollments.map((e) => e.courseId));
  const statusByCourseId = new Map(user.enrollments.map((e) => [e.courseId, e.status]));

  const enrolledCourses = activeEnrollments.map((e) => {
    const lessonIds = e.course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const completedCount = lessonIds.filter((id) => completedSet.has(id)).length;
    return {
      id: e.course.id,
      slug: e.course.slug,
      title: e.course.title,
      category: e.course.category,
      tag: e.course.tag,
      description: e.course.description,
      totalLessons: lessonIds.length,
      completedLessons: completedCount,
    };
  });

  const availableCourses = allCourses
    .filter((c) => !activeIds.has(c.id))
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      category: c.category,
      tag: c.tag,
      description: c.description,
      totalLessons: c.modules.flatMap((m) => m.lessons).length,
      enrollmentStatus: statusByCourseId.get(c.id) ?? null,
    }));

  const profileSummary = user.studentProfile
    ? {
        phone: decryptField(user.studentProfile.phoneEncrypted),
        address: decryptField(user.studentProfile.addressEncrypted),
        targetProgram: user.studentProfile.targetProgram,
        preferredMode: user.studentProfile.preferredMode,
      }
    : null;

  return (
    <DashboardClient
      user={{
        name: user.name || 'Student',
        email: user.email,
        role: user.role,
      }}
      profile={profileSummary}
      enrolledCourses={enrolledCourses}
      availableCourses={availableCourses}
      accessError={searchParams.error}
    />
  );
}
