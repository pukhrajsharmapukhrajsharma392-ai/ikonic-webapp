import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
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

  const limit = checkRateLimit(req, {
    bucket: 'enrollments-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!session.user.registrationCompleted && session.user.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Please complete your student profile before enrolling.' },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid courseId' }, { status: 400 });
  }

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId, published: true },
  });
  if (!course) {
    return NextResponse.json({ error: 'Course not found' }, { status: 404 });
  }

  const enrollment = await prisma.enrollment.upsert({
    where: {
      userId_courseId: {
        userId: session.user.id,
        courseId: course.id,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      userId: session.user.id,
      courseId: course.id,
      status: 'ACTIVE',
    },
  });

  return applyRateLimitHeaders(
    attachCorsHeaders(req, NextResponse.json({ enrollment }, { status: 201 })),
    limit
  );
}
