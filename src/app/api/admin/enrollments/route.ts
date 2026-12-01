import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const updateEnrollmentSchema = z.object({
  enrollmentId: z.string().min(1),
  status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']),
});

/**
 * Admin-only endpoint to approve (ACTIVE), pause (PENDING), or suspend (SUSPENDED)
 * a student's course enrollment.
 */
export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = checkRateLimit(req, {
    bucket: 'admin-enrollments-patch',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      ),
      limit
    );
  }
  if (session.user.role !== 'ADMIN') {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 })
      ),
      limit
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
      ),
      limit
    );
  }

  const parsed = updateEnrollmentSchema.safeParse(body);
  if (!parsed.success) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
          { status: 400 }
        )
      ),
      limit
    );
  }

  const existing = await prisma.enrollment.findUnique({
    where: { id: parsed.data.enrollmentId },
  });
  if (!existing) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Enrollment record not found' }, { status: 404 })
      ),
      limit
    );
  }

  const updated = await prisma.enrollment.update({
    where: { id: existing.id },
    data: { status: parsed.data.status },
    include: { course: { select: { title: true, slug: true } } },
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(
      req,
      NextResponse.json({
        message: `Updated ${updated.course.title} enrollment to ${updated.status}.`,
        enrollment: updated,
      })
    ),
    limit
  );
}
