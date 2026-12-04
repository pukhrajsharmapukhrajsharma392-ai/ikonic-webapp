import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson } from '@/lib/api-utils';
import { enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { dispatchNotification } from '@/lib/email';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode, normalizeIndianPhone } from '@/lib/security';

const admissionSchema = z.object({
  studentName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(8, 'Valid phone/WhatsApp number is required').max(20),
  email: z.string().trim().email('Valid email is required').optional().or(z.literal('')),
  courseInterested: z.string().trim().min(2, 'Please select a course').max(120),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']).default('OFFLINE'),
  source: z.enum(['WALK_IN', 'WEBSITE', 'PHONE', 'WHATSAPP', 'SOCIAL']).default('WEBSITE'),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'public-admission-post',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return buildApiJson(req, limit, { error: 'Invalid JSON payload' }, 400);
  }

  const parsed = admissionSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiJson(
      req,
      limit,
      { error: parsed.error.issues[0]?.message ?? 'Invalid admission enquiry' },
      400
    );
  }

  const d = parsed.data;
  const cleanPhone = normalizeIndianPhone(d.phone);
  const enquiryCode = generateUniqueCode('ENQ');
  const followUpDate = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const enquiry = await prisma.enquiry.create({
    data: {
      enquiryCode,
      studentName: d.studentName,
      phoneEncrypted: encryptField(d.phone),
      phoneLast4: cleanPhone.slice(-4),
      email: d.email || null,
      source: d.source,
      courseInterested: d.courseInterested,
      preferredMode: d.preferredMode,
      notes: d.notes || null,
      followUpDate,
      status: 'NEW',
      inCallQueue: true,
      callPriority: 'HIGH',
    },
    select: {
      id: true,
      enquiryCode: true,
      studentName: true,
      courseInterested: true,
      status: true,
    },
  });

  if (d.email) {
    await dispatchNotification({
      recipientEmail: d.email,
      eventType: 'ADMISSION',
      title: `Admission Enquiry Received (${enquiryCode})`,
      message: `Thank you ${d.studentName}! Your admission enquiry for ${d.courseInterested} is registered (${enquiryCode}). Our counselling team at JNV Colony, Bikaner will call you shortly.`,
      channel: 'EMAIL',
    }).catch(() => undefined);
  }

  void triggerAutoSheetSync('ENQUIRY');

  return buildApiJson(
    req,
    limit,
    {
      message: 'Admission enquiry submitted successfully! Counselling team will contact you soon.',
      enquiry,
    },
    201
  );
}
