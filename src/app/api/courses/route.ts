import { NextRequest, NextResponse } from 'next/server';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

/**
 * Public catalog endpoint returning published courses, pricing, syllabus counts, and module outlines.
 * Private unlisted YouTube video links and Google Drive folder IDs are intentionally NEVER exposed here.
 */
export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'courses-list',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const courses = await prisma.course.findMany({
    where: { published: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      title: true,
      category: true,
      tag: true,
      description: true,
      imageUrl: true,
      priceInr: true,
      currency: true,
      driveFolder: { select: { id: true } },
      _count: { select: { batches: true, syllabus: true } },
      modules: {
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          title: true,
          lessons: {
            where: { isPublished: true },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              title: true,
              durationLabel: true,
            },
          },
        },
      },
    },
  });

  const safeCourses = courses.map(({ driveFolder, ...rest }) => ({
    ...rest,
    hasDrivePack: Boolean(driveFolder),
  }));

  return applyRateLimitHeaders(
    attachCorsHeaders(req, NextResponse.json({ courses: safeCourses })),
    limit
  );
}
