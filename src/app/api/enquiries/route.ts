import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { decryptField, encryptField } from '@/lib/crypto';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode, normalizeIndianPhone } from '@/lib/security';

const createEnquirySchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  source: z.enum(['WALK_IN', 'WEBSITE', 'PHONE', 'WHATSAPP', 'SOCIAL']).default('WALK_IN'),
  courseInterested: z.string().trim().min(2).max(120),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']).default('OFFLINE'),
  callPriority: z.enum(['LOW', 'NORMAL', 'HIGH']).default('NORMAL'),
  followUpDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
});

const updateEnquirySchema = z.object({
  id: z.string().min(1),
  status: z
    .enum(['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'FOLLOW_UP', 'CONVERTED', 'CLOSED'])
    .optional(),
  inCallQueue: z.boolean().optional(),
  callPriority: z.enum(['LOW', 'NORMAL', 'HIGH']).optional(),
  followUpDate: z.string().optional().nullable(),
  followUpNote: z.string().trim().max(600).optional(),
  outcome: z
    .enum(['CONNECTED', 'NO_ANSWER', 'CALLBACK', 'INTERESTED', 'ENROLLED', 'NOT_INTERESTED'])
    .optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'enquiries-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'MANAGE_ENQUIRIES');
    const queueOnly = req.nextUrl.searchParams.get('callQueue') === 'true';

    const enquiries = await prisma.enquiry.findMany({
      where: queueOnly ? { inCallQueue: true } : {},
      orderBy: [{ inCallQueue: 'desc' }, { createdAt: 'desc' }],
      take: 150,
      include: {
        followUps: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    return buildApiJson(req, limit, {
      enquiries: enquiries.map((e) => ({
        id: e.id,
        enquiryCode: e.enquiryCode,
        studentName: e.studentName,
        phone: decryptField(e.phoneEncrypted),
        email: e.email,
        source: e.source,
        courseInterested: e.courseInterested,
        preferredMode: e.preferredMode,
        notes: e.notes,
        enquiryDate: e.enquiryDate,
        followUpDate: e.followUpDate,
        status: e.status,
        inCallQueue: e.inCallQueue,
        callPriority: e.callPriority,
        followUps: e.followUps,
      })),
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch enquiries');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'enquiries-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_ENQUIRIES');
    const body = await req.json();
    const parsed = createEnquirySchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid enquiry fields' },
        400
      );
    }

    const d = parsed.data;
    const cleanPhone = normalizeIndianPhone(d.phone);
    const enquiry = await prisma.enquiry.create({
      data: {
        enquiryCode: generateUniqueCode('ENQ'),
        studentName: d.studentName,
        phoneEncrypted: encryptField(d.phone),
        phoneLast4: cleanPhone.slice(-4),
        email: d.email || null,
        source: d.source,
        courseInterested: d.courseInterested,
        preferredMode: d.preferredMode,
        callPriority: d.callPriority,
        followUpDate: d.followUpDate ? new Date(d.followUpDate) : null,
        notes: d.notes || null,
        inCallQueue: true,
        assignedToId: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'ENQUIRY_CREATED',
      targetType: 'Enquiry',
      targetId: enquiry.id,
      metadata: { enquiryCode: enquiry.enquiryCode, source: d.source },
      req,
    });

    void triggerAutoSheetSync('ENQUIRY', actor.userId);
    return buildApiJson(req, limit, { enquiry }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create enquiry');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'enquiries-patch',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN', 'PRINCIPAL'], 'MANAGE_ENQUIRIES');
    const body = await req.json();
    const parsed = updateEnquirySchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid enquiry update' }, 400);
    }

    const d = parsed.data;
    const nextQueueState =
      d.status === 'CONVERTED' || d.status === 'CLOSED'
        ? false
        : d.inCallQueue;

    const updated = await prisma.$transaction(async (tx) => {
      const enq = await tx.enquiry.update({
        where: { id: d.id },
        data: {
          ...(d.status ? { status: d.status } : {}),
          ...(nextQueueState !== undefined ? { inCallQueue: nextQueueState } : {}),
          ...(d.callPriority ? { callPriority: d.callPriority } : {}),
          ...(d.followUpDate !== undefined
            ? { followUpDate: d.followUpDate ? new Date(d.followUpDate) : null }
            : {}),
        },
      });

      if (d.followUpNote && d.outcome) {
        await tx.enquiryFollowUp.create({
          data: {
            enquiryId: enq.id,
            note: d.followUpNote,
            outcome: d.outcome,
            nextFollowUpDate: d.followUpDate ? new Date(d.followUpDate) : null,
            createdById: actor.userId,
          },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ENQUIRY_UPDATED',
        targetType: 'Enquiry',
        targetId: enq.id,
        metadata: { status: d.status, outcome: d.outcome },
        req,
        db: tx,
      });

      return enq;
    });

    void triggerAutoSheetSync('ENQUIRY', actor.userId);
    return buildApiJson(req, limit, { enquiry: updated });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update enquiry');
  }
}
