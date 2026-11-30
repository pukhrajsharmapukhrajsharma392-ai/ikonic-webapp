import { prisma } from './prisma';

export class LessonAccessError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = 'LessonAccessError';
    this.status = status;
  }
}

/**
 * Verifies that a student has an ACTIVE enrollment in a published course
 * containing the requested published lesson.
 */
export async function authorizeLessonAccess(userId: string, lessonId: string) {
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      course: {
        published: true,
        modules: {
          some: {
            lessons: {
              some: {
                id: lessonId,
                isPublished: true,
              },
            },
          },
        },
      },
    },
  });

  if (!enrollment) {
    throw new LessonAccessError(
      'Unauthorized: Student is not actively enrolled or course is unpublished.',
      403
    );
  }

  return true;
}
