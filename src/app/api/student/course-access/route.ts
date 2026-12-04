import { NextRequest } from 'next/server';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { requireAuthenticatedUser } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

/**
 * Returns strictly the authenticated student's purchased/active courses and granted Google Drive links.
 * Never returns folder IDs when access is revoked, failed, or pending.
 */
export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'student-course-access-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();

    const [enrollments, driveAccesses, payments] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId: actor.userId },
        include: {
          course: {
            select: {
              id: true,
              slug: true,
              title: true,
              category: true,
              priceInr: true,
              driveFolder: { select: { webViewLink: true, folderName: true } },
            },
          },
        },
      }),
      prisma.courseDriveAccess.findMany({
        where: { userId: actor.userId },
        include: {
          course: {
            select: {
              id: true,
              slug: true,
              title: true,
              driveFolder: { select: { webViewLink: true, folderName: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.paymentTransaction.findMany({
        where: { studentId: actor.userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { course: { select: { title: true, slug: true } } },
      }),
    ]);

    return buildApiJson(req, limit, {
      enrollments: enrollments.map((e) => ({
        id: e.id,
        status: e.status,
        courseId: e.course.id,
        courseSlug: e.course.slug,
        courseTitle: e.course.title,
        category: e.course.category,
      })),
      driveAccesses: driveAccesses.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        courseTitle: a.course.title,
        courseSlug: a.course.slug,
        googleEmail: a.googleEmail,
        status: a.status,
        grantedAt: a.grantedAt,
        revokedAt: a.revokedAt,
        lastError: a.status === 'FAILED' ? a.lastError : null,
        folderName: a.status === 'GRANTED' ? a.course.driveFolder?.folderName ?? null : null,
        webViewLink: a.status === 'GRANTED' ? a.course.driveFolder?.webViewLink ?? null : null,
      })),
      payments,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load course access');
  }
}
