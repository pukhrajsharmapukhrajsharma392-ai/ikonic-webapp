import { NextRequest, NextResponse } from 'next/server';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import {
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { getPrivateDocumentStream, sanitizeFileName } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: { noteId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'files-note-download',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const note = await prisma.classNote.findUnique({
      where: { id: params.noteId },
    });

    if (!note) {
      return buildApiJson(req, limit, { error: 'Document not found' }, 404);
    }

    // Ownership / Enrollment / Batch authorization before streaming private Blob
    if (actor.role === 'STUDENT') {
      const [enr, batchIds] = await Promise.all([
        prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: actor.userId, courseId: note.courseId } },
          select: { status: true },
        }),
        getStudentBatchIds(actor.userId),
      ]);
      const batchMatch = note.batchId && batchIds.includes(note.batchId);
      const courseMatch = !note.batchId && enr?.status === 'ACTIVE';
      if (!batchMatch && !courseMatch) {
        return buildApiJson(req, limit, { error: 'Forbidden: Not enrolled in this course or batch' }, 403);
      }
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      const childMembership = await prisma.batchStudent.findFirst({
        where: { studentId: { in: childIds }, status: 'ACTIVE', ...(note.batchId ? { batchId: note.batchId } : {}) },
      });
      if (!childMembership) {
        return buildApiJson(req, limit, { error: 'Forbidden: Child not enrolled in batch' }, 403);
      }
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      if (note.uploadedById !== actor.userId && (!note.batchId || !batchIds.includes(note.batchId))) {
        return buildApiJson(req, limit, { error: 'Forbidden: Batch not assigned' }, 403);
      }
    }

    const blobRes = await getPrivateDocumentStream(note.blobPathname);
    if (!blobRes || blobRes.statusCode !== 200 || !blobRes.stream) {
      return buildApiJson(req, limit, { error: 'Stored file unavailable' }, 404);
    }

    return new NextResponse(blobRes.stream, {
      status: 200,
      headers: {
        'Content-Type': note.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${sanitizeFileName(note.fileName)}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to download class note');
  }
}
