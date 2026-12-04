import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  canTeacherAccessBatch,
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { dispatchNotification } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { uploadPrivateDocument, validateUploadedFile } from '@/lib/storage';

const reviewSchema = z.object({
  submissionId: z.string().min(1),
  status: z.enum(['REVIEWED', 'RESUBMIT_REQUIRED']),
  teacherFeedback: z.string().trim().max(1000).optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'homework-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const batchIdParam = req.nextUrl.searchParams.get('batchId')?.trim() || undefined;

    let whereClause: Record<string, unknown> = batchIdParam ? { batchId: batchIdParam } : {};
    let submissionFilter: Record<string, unknown> | undefined;

    if (actor.role === 'STUDENT') {
      const batchIds = await getStudentBatchIds(actor.userId);
      whereClause = {
        batchId: { in: batchIds },
        ...(batchIdParam ? { batchId: batchIdParam } : {}),
      };
      submissionFilter = { studentId: actor.userId };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      const childBatches = await prisma.batchStudent.findMany({
        where: { studentId: { in: childIds }, status: 'ACTIVE' },
        select: { batchId: true },
      });
      whereClause = { batchId: { in: childBatches.map((b) => b.batchId) } };
      submissionFilter = { studentId: { in: childIds } };
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      if (batchIdParam && !batchIds.includes(batchIdParam)) {
        return buildApiJson(req, limit, { error: 'Forbidden: Batch not assigned to you' }, 403);
      }
      whereClause = { batchId: batchIdParam ? batchIdParam : { in: batchIds } };
    }

    const homeworks = await prisma.homework.findMany({
      where: whereClause,
      orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        batch: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, name: true } },
        submissions: {
          ...(submissionFilter ? { where: submissionFilter } : {}),
          include: {
            student: {
              select: {
                id: true,
                name: true,
                studentProfile: { select: { studentCode: true } },
              },
            },
          },
        },
      },
    });

    return buildApiJson(req, limit, { homeworks });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch homework');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'homework-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_HOMEWORK'
    );

    const contentType = req.headers.get('content-type') || '';
    let title = '';
    let instructions = '';
    let batchId = '';
    let dueDateStr = '';
    let attachmentFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      title = String(fd.get('title') ?? '').trim();
      instructions = String(fd.get('instructions') ?? '').trim();
      batchId = String(fd.get('batchId') ?? '').trim();
      dueDateStr = String(fd.get('dueDate') ?? '').trim();
      const f = fd.get('file');
      if (f instanceof File && f.size > 0) attachmentFile = f;
    } else {
      const body = await req.json();
      title = String(body.title ?? '').trim();
      instructions = String(body.instructions ?? '').trim();
      batchId = String(body.batchId ?? '').trim();
      dueDateStr = String(body.dueDate ?? '').trim();
    }

    if (title.length < 2 || instructions.length < 3 || !batchId || !dueDateStr) {
      return buildApiJson(
        req,
        limit,
        { error: 'Title, instructions, batchId, and dueDate are required.' },
        400
      );
    }

    const dueDate = new Date(dueDateStr);
    if (Number.isNaN(dueDate.getTime())) {
      return buildApiJson(req, limit, { error: 'Invalid due date.' }, 400);
    }

    if (actor.role === 'TEACHER') {
      const ok = await canTeacherAccessBatch(actor.userId, batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    let attachmentMeta:
      | { safeName: string; mimeType: string; blobPathname: string }
      | undefined;

    if (attachmentFile) {
      const validated = await validateUploadedFile(attachmentFile);
      const uploaded = await uploadPrivateDocument('homework', validated);
      attachmentMeta = {
        safeName: validated.safeName,
        mimeType: validated.mimeType,
        blobPathname: uploaded.blobPathname,
      };
    }

    const hw = await prisma.homework.create({
      data: {
        title,
        instructions,
        batchId,
        teacherId: actor.userId,
        dueDate,
        ...(attachmentMeta
          ? {
              attachmentName: attachmentMeta.safeName,
              attachmentMime: attachmentMeta.mimeType,
              attachmentBlobPathname: attachmentMeta.blobPathname,
            }
          : {}),
      },
      include: { batch: { select: { name: true } } },
    });

    const batchStudents = await prisma.batchStudent.findMany({
      where: { batchId, status: 'ACTIVE' },
      include: { student: { select: { id: true, email: true } } },
    });

    for (const row of batchStudents) {
      await dispatchNotification({
        userId: row.student.id,
        recipientEmail: row.student.email,
        eventType: 'HOMEWORK_NEW',
        title: `New Homework: ${hw.title} (${hw.batch.name})`,
        message: `New assignment "${hw.title}" due ${dueDate.toISOString().slice(0, 10)}.`,
        channel: 'IN_APP',
      }).catch(() => undefined);
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: 'HOMEWORK_CREATED',
      targetType: 'Homework',
      targetId: hw.id,
      metadata: { batchId, title: hw.title },
      req,
    });

    return buildApiJson(req, limit, { homework: hw }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create homework');
  }
}

export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'homework-put',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const contentType = req.headers.get('content-type') || '';

    // Teacher / Admin review flow (JSON)
    if (!contentType.includes('multipart/form-data') && actor.role !== 'STUDENT') {
      await requireRoleAndPermission(
        ['ADMIN', 'PRINCIPAL', 'TEACHER'],
        'MANAGE_HOMEWORK'
      );
      const body = await req.json();
      const parsed = reviewSchema.safeParse(body);
      if (!parsed.success) {
        return buildApiJson(req, limit, { error: 'Invalid review payload' }, 400);
      }

      const sub = await prisma.homeworkSubmission.findUnique({
        where: { id: parsed.data.submissionId },
        include: { homework: { select: { batchId: true } } },
      });
      if (!sub) return buildApiJson(req, limit, { error: 'Submission not found' }, 404);

      if (actor.role === 'TEACHER') {
        const ok = await canTeacherAccessBatch(actor.userId, sub.homework.batchId);
        if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
      }

      const updated = await prisma.homeworkSubmission.update({
        where: { id: sub.id },
        data: {
          status: parsed.data.status,
          teacherFeedback: parsed.data.teacherFeedback || null,
          reviewedAt: new Date(),
        },
      });

      return buildApiJson(req, limit, { submission: updated });
    }

    // Student submission flow (multipart/form-data or JSON)
    if (actor.role !== 'STUDENT' && actor.role !== 'ADMIN') {
      return buildApiJson(req, limit, { error: 'Only students submit homework' }, 403);
    }

    let homeworkId = '';
    let submissionText = '';
    let file: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      homeworkId = String(fd.get('homeworkId') ?? '').trim();
      submissionText = String(fd.get('submissionText') ?? '').trim();
      const f = fd.get('file');
      if (f instanceof File && f.size > 0) file = f;
    } else {
      const body = await req.json();
      homeworkId = String(body.homeworkId ?? '').trim();
      submissionText = String(body.submissionText ?? '').trim();
    }

    if (!homeworkId || (!submissionText && !file)) {
      return buildApiJson(
        req,
        limit,
        { error: 'Homework ID and either written answer or file attachment are required.' },
        400
      );
    }

    const hw = await prisma.homework.findUnique({ where: { id: homeworkId } });
    if (!hw) return buildApiJson(req, limit, { error: 'Homework not found' }, 404);

    if (actor.role === 'STUDENT') {
      const membership = await prisma.batchStudent.findUnique({
        where: { batchId_studentId: { batchId: hw.batchId, studentId: actor.userId } },
      });
      if (!membership || membership.status !== 'ACTIVE') {
        return buildApiJson(
          req,
          limit,
          { error: 'Forbidden: You are not enrolled in this batch' },
          403
        );
      }
    }

    let fileData:
      | {
          fileName: string;
          mimeType: string;
          fileSizeBytes: number;
          blobPathname: string;
        }
      | undefined;

    if (file) {
      const validated = await validateUploadedFile(file);
      const uploaded = await uploadPrivateDocument('submissions', validated);
      fileData = {
        fileName: validated.safeName,
        mimeType: validated.mimeType,
        fileSizeBytes: validated.sizeBytes,
        blobPathname: uploaded.blobPathname,
      };
    }

    const submission = await prisma.homeworkSubmission.upsert({
      where: {
        homeworkId_studentId: { homeworkId, studentId: actor.userId },
      },
      update: {
        submissionText: submissionText || null,
        status: 'SUBMITTED',
        submittedAt: new Date(),
        ...(fileData ? fileData : {}),
      },
      create: {
        homeworkId,
        studentId: actor.userId,
        submissionText: submissionText || null,
        status: 'SUBMITTED',
        ...(fileData ? fileData : {}),
      },
    });

    return buildApiJson(req, limit, { submission }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to process homework submission');
  }
}
