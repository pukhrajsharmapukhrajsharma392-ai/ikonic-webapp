import { getServerSession } from 'next-auth';
import type { UserRole } from '@/types/next-auth';
import { authOptions } from './auth';
import { hasPermission, normalizeRole, type PermissionKey } from './permissions';
import { prisma } from './prisma';

export class LessonAccessError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = 'LessonAccessError';
    this.status = status;
  }
}

export class ApiAuthError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiAuthError';
    this.status = status;
  }
}

/**
 * Verifies that a student has an ACTIVE enrollment in a published course
 * containing the requested published lesson (or an active purchased course grant).
 */
export async function authorizeLessonAccess(userId: string, lessonId: string) {
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      user: {
        isActive: true,
      },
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

export async function requireAuthenticatedUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    throw new ApiAuthError('Authentication required or session expired.', 401);
  }
  return {
    userId: session.user.id,
    role: normalizeRole(session.user.role),
    email: session.user.email ?? '',
    name: session.user.name ?? '',
    registrationCompleted: session.user.registrationCompleted,
  };
}

export async function requireRoleAndPermission(
  allowedRoles: UserRole[],
  permission?: PermissionKey
) {
  const actor = await requireAuthenticatedUser();
  if (!allowedRoles.includes(actor.role)) {
    throw new ApiAuthError('Forbidden: You do not have role access to this resource.', 403);
  }

  if (permission) {
    const allowed = await hasPermission(actor.role, permission);
    if (!allowed) {
      throw new ApiAuthError(`Forbidden: Missing required permission (${permission}).`, 403);
    }
  }

  return actor;
}

/**
 * Returns student User IDs strictly linked to the given Parent User ID.
 */
export async function getLinkedStudentUserIds(parentUserId: string): Promise<string[]> {
  const parentProfile = await prisma.parentProfile.findUnique({
    where: { userId: parentUserId },
    select: {
      links: {
        select: {
          studentProfile: {
            select: { userId: true },
          },
        },
      },
    },
  });

  if (!parentProfile) return [];
  return parentProfile.links.map((l) => l.studentProfile.userId);
}

/**
 * Ensures a Parent can only read records belonging to their linked children.
 */
export async function assertParentChildAccess(
  parentUserId: string,
  studentUserId: string
): Promise<void> {
  const linkedIds = await getLinkedStudentUserIds(parentUserId);
  if (!linkedIds.includes(studentUserId)) {
    throw new ApiAuthError(
      'Forbidden: Parent accounts can only view linked child records.',
      403
    );
  }
}

export async function getTeacherBatchIds(teacherUserId: string): Promise<string[]> {
  const [primary, assigned] = await Promise.all([
    prisma.batch.findMany({
      where: { primaryTeacherId: teacherUserId },
      select: { id: true },
    }),
    prisma.batchTeacher.findMany({
      where: { teacherId: teacherUserId },
      select: { batchId: true },
    }),
  ]);

  const set = new Set<string>();
  primary.forEach((b) => set.add(b.id));
  assigned.forEach((b) => set.add(b.batchId));
  return Array.from(set);
}

export async function canTeacherAccessBatch(
  teacherUserId: string,
  batchId: string
): Promise<boolean> {
  const batchIds = await getTeacherBatchIds(teacherUserId);
  return batchIds.includes(batchId);
}

export async function getStudentBatchIds(studentUserId: string): Promise<string[]> {
  const rows = await prisma.batchStudent.findMany({
    where: { studentId: studentUserId, status: 'ACTIVE' },
    select: { batchId: true },
  });
  return rows.map((r) => r.batchId);
}
