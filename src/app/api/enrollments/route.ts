import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const enrollSchema = z.object({
  courseId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'enrollments-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return applyRateLimitHeaders(
      withNoStoreHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
        )
      ),
      limit
    );
  }
  if (!session.user.registrationCompleted && session.user.role !== 'ADMIN') {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          { error: 'Please complete your student profile before requesting enrollment.' },
          { status: 403 }
        )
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
        NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
      ),
      limit
    );
  }

  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Invalid courseId' }, { status: 400 })
      ),
      limit
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId, published: true },
  });
  if (!course) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Course not found' }, { status: 404 })
      ),
      limit
    );
  }

  const isAdmin = session.user.role === 'ADMIN';
  const enrollment = await prisma.enrollment.upsert({
    where: {
      userId_courseId: {
        userId: session.user.id,
        courseId: course.id,
      },
    },
    // Keep update empty so users cannot reactivate a SUSPENDED/REVOKED enrollment
    update: {},
    create: {
      userId: session.user.id,
      courseId: course.id,
      status: isAdmin ? 'ACTIVE' : 'PENDING',
    },
  });

  if (enrollment.status !== 'ACTIVE' && enrollment.status !== 'PENDING') {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          {
            error:
              'This enrollment is currently inactive or suspended. Please contact Ikonic Education administration.',
            enrollment,
          },
          { status: 403 }
        )
      ),
      limit
    );
  }

  return applyRateLimitHeaders(
    withNoStoreHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          {
            enrollment,
            message:
              enrollment.status === 'ACTIVE'
                ? 'Course enrollment is active.'
                : 'Enrollment request submitted and awaiting admin approval.',
          },
          { status: enrollment.status === 'PENDING' ? 201 : 200 }
        )
      )
    ),
    limit
  );
}
