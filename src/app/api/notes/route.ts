import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  canTeacherAccessBatch,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { deletePrivateDocument, uploadPrivateDocument, validateUploadedFile } from '@/lib/storage';

const noteMetaSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional(),
  courseId: z.string().min(1),
  batchId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'notes-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const courseIdParam = req.nextUrl.searchParams.get('courseId')?.trim() || undefined;
    const batchIdParam = req.nextUrl.searchParams.get('batchId')?.trim() || undefined;

    let whereClause: Record<string, unknown> = {
      ...(courseIdParam ? { courseId: courseIdParam } : {}),
      ...(batchIdParam ? { batchId: batchIdParam } : {}),
    };

    if (actor.role === 'STUDENT') {
      const [enrollments, batchIds] = await Promise.all([
        prisma.enrollment.findMany({
          where: { userId: actor.userId, status: 'ACTIVE' },
          select: { courseId: true },
        }),
        getStudentBatchIds(actor.userId),
      ]);
      const courseIds = enrollments.map((e) => e.courseId);
      whereClause = {
        OR: [
          { batchId: { in: batchIds } },
          { batchId: null, courseId: { in: courseIds } },
        ],
        ...(courseIdParam ? { courseId: courseIdParam } : {}),
        ...(batchIdParam ? { batchId: batchIdParam } : {}),
      };
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      whereClause = {
        OR: [{ uploadedById: actor.userId }, { batchId: { in: batchIds } }],
        ...(courseIdParam ? { courseId: courseIdParam } : {}),
        ...(batchIdParam ? { batchId: batchIdParam } : {}),
      };
    }

    const notes = await prisma.classNote.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        title: true,
        description: true,
        courseId: true,
        batchId: true,
        fileName: true,
        mimeType: true,
        fileSizeBytes: true,
        createdAt: true,
        course: { select: { title: true } },
        batch: { select: { name: true } },
        uploadedBy: { select: { name: true, role: true } },
      },
    });

    return buildApiJson(req, limit, { notes });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch class notes');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'notes-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_CLASS_NOTES'
    );

    const formData = await req.formData();
    const rawFile = formData.get('file');
    if (!(rawFile instanceof File)) {
      return buildApiJson(req, limit, { error: 'Please select a PDF or document file' }, 400);
    }

    const parsedMeta = noteMetaSchema.safeParse({
      title: String(formData.get('title') ?? ''),
      description: formData.get('description')
        ? String(formData.get('description'))
        : undefined,
      courseId: String(formData.get('courseId') ?? ''),
      batchId: formData.get('batchId') ? String(formData.get('batchId')) : null,
    });

    if (!parsedMeta.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsedMeta.error.issues[0]?.message ?? 'Invalid class note metadata' },
        400
      );
    }

    const meta = parsedMeta.data;
    if (actor.role === 'TEACHER' && meta.batchId) {
      const ok = await canTeacherAccessBatch(actor.userId, meta.batchId);
      if (!ok) {
        return buildApiJson(req, limit, { error: 'Forbidden: Batch not assigned to you' }, 403);
      }
    }

    const validated = await validateUploadedFile(rawFile);
    const uploaded = await uploadPrivateDocument('notes', validated);

    const note = await prisma.classNote.create({
      data: {
        title: meta.title,
        description: meta.description || null,
        courseId: meta.courseId,
        batchId: meta.batchId || null,
        fileName: validated.safeName,
        mimeType: validated.mimeType,
        fileSizeBytes: validated.sizeBytes,
        blobPathname: uploaded.blobPathname,
        blobUrl: uploaded.blobUrl,
        uploadedById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'CLASS_NOTE_UPLOADED',
      targetType: 'ClassNote',
      targetId: note.id,
      metadata: { title: note.title, courseId: meta.courseId, batchId: meta.batchId, sizeBytes: validated.sizeBytes },
      req,
    });

    return buildApiJson(
      req,
      limit,
      {
        note: {
          id: note.id,
          title: note.title,
          fileName: note.fileName,
          fileSizeBytes: note.fileSizeBytes,
          createdAt: note.createdAt,
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to upload class note');
  }
}

export async function DELETE(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'notes-delete',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_CLASS_NOTES'
    );
    const noteId = req.nextUrl.searchParams.get('id')?.trim();
    if (!noteId) return buildApiJson(req, limit, { error: 'Note id is required' }, 400);

    const note = await prisma.classNote.findUnique({ where: { id: noteId } });
    if (!note) return buildApiJson(req, limit, { error: 'Class note not found' }, 404);

    if (actor.role === 'TEACHER' && note.uploadedById !== actor.userId) {
      return buildApiJson(req, limit, { error: 'Only uploader or Admin can delete this note' }, 403);
    }

    await deletePrivateDocument(note.blobPathname);
    await prisma.classNote.delete({ where: { id: note.id } });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'CLASS_NOTE_DELETED',
      targetType: 'ClassNote',
      targetId: note.id,
      req,
    });

    return buildApiJson(req, limit, { deleted: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to delete class note');
  }
}
