import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { recordAuditLog, withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitErrorResponse,
  type RateLimitResult,
} from '@/lib/rate-limit';

const updateEnrollmentSchema = z.object({
  enrollmentId: z.string().min(1),
  status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']),
});

function enrollmentAdminJson(
  req: NextRequest,
  limit: RateLimitResult,
  body: unknown,
  status = 200
) {
  return applyRateLimitHeaders(
    withNoStoreHeaders(attachCorsHeaders(req, NextResponse.json(body, { status }))),
    limit
  );
}

/**
 * Admin-only endpoint to approve (ACTIVE), pause (PENDING), or suspend (SUSPENDED)
 * a student's course enrollment, recording every status transition in AuditLog.
 */
export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-enrollments-patch',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return enrollmentAdminJson(req, limit, { error: 'Authentication required' }, 401);
  }
  if (session.user.role !== 'ADMIN') {
    return enrollmentAdminJson(
      req,
      limit,
      { error: 'Forbidden: Admin access only' },
      403
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return enrollmentAdminJson(req, limit, { error: 'Invalid JSON request body' }, 400);
  }

  const parsed = updateEnrollmentSchema.safeParse(body);
  if (!parsed.success) {
    return enrollmentAdminJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      400
    );
  }

  const existing = await prisma.enrollment.findUnique({
    where: { id: parsed.data.enrollmentId },
  });
  if (!existing) {
    return enrollmentAdminJson(req, limit, { error: 'Enrollment record not found' }, 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.update({
      where: { id: existing.id },
      data: { status: parsed.data.status },
      include: { course: { select: { title: true, slug: true } } },
    });

    await recordAuditLog({
      actorId: session.user.id,
      action: 'ADMIN_UPDATE_ENROLLMENT',
      targetType: 'Enrollment',
      targetId: existing.id,
      metadata: {
        studentId: existing.userId,
        courseId: existing.courseId,
        courseSlug: enrollment.course.slug,
        previousStatus: existing.status,
        newStatus: parsed.data.status,
      },
      req,
      db: tx,
    });

    return enrollment;
  });

  return enrollmentAdminJson(req, limit, {
    message: `Updated ${updated.course.title} enrollment to ${updated.status}.`,
    enrollment: updated,
  });
}
