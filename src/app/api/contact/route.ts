import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const contactEnquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter at least 2 characters for your name.')
    .max(120, 'Name must be 120 characters or fewer.'),
  contact: z
    .string()
    .trim()
    .min(5, 'Please provide a valid phone number or email address.')
    .max(120, 'Contact details must be 120 characters or fewer.'),
  course: z.string().trim().min(1, 'Please select a course or subject.').max(120),
  mode: z.enum(['Offline Classroom', 'Online Classes', 'Both / Flexible']),
  message: z.string().trim().max(1000, 'Message must be under 1000 characters.').optional(),
});

/**
 * Validated, rate-limited public enquiry endpoint for the Contact page.
 */
export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'contact-enquiry',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
      ),
      limit
    );
  }

  const parsed = contactEnquirySchema.safeParse(rawBody);
  if (!parsed.success) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          {
            error: parsed.error.issues[0]?.message || 'Please check your enquiry fields.',
          },
          { status: 400 }
        )
      ),
      limit
    );
  }

  const referenceId = `IKE-${Date.now().toString(36).toUpperCase()}`;

  return applyRateLimitHeaders(
    attachCorsHeaders(
      req,
      NextResponse.json(
        {
          ok: true,
          referenceId,
          receivedAt: new Date().toISOString(),
          summary: {
            name: parsed.data.name,
            contact: parsed.data.contact,
            course: parsed.data.course,
            mode: parsed.data.mode,
          },
        },
        { status: 201 }
      )
    ),
    limit
  );
}
