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
  { params }: { params: { kind: string; id: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'files-homework-download',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const { kind, id } = params;

    let blobPathname: string | null = null;
    let fileName = 'document';
    let mimeType = 'application/octet-stream';

    if (kind === 'assignment') {
      const hw = await prisma.homework.findUnique({ where: { id } });
      if (!hw || !hw.attachmentBlobPathname) {
        return buildApiJson(req, limit, { error: 'Attachment not found' }, 404);
      }

      if (actor.role === 'STUDENT') {
        const batches = await getStudentBatchIds(actor.userId);
        if (!batches.includes(hw.batchId)) {
          return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
        }
      } else if (actor.role === 'PARENT') {
        const children = await getLinkedStudentUserIds(actor.userId);
        const match = await prisma.batchStudent.findFirst({
          where: { batchId: hw.batchId, studentId: { in: children }, status: 'ACTIVE' },
        });
        if (!match) return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
      } else if (actor.role === 'TEACHER') {
        const batches = await getTeacherBatchIds(actor.userId);
        if (!batches.includes(hw.batchId)) {
          return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
        }
      }

      blobPathname = hw.attachmentBlobPathname;
      fileName = hw.attachmentName || 'homework';
      mimeType = hw.attachmentMime || mimeType;
    } else if (kind === 'submission') {
      const sub = await prisma.homeworkSubmission.findUnique({
        where: { id },
        include: { homework: { select: { batchId: true } } },
      });
      if (!sub || !sub.blobPathname) {
        return buildApiJson(req, limit, { error: 'Submission file not found' }, 404);
      }

      if (actor.role === 'STUDENT' && sub.studentId !== actor.userId) {
        return buildApiJson(req, limit, { error: 'Forbidden: Only your own submission' }, 403);
      } else if (actor.role === 'PARENT') {
        const children = await getLinkedStudentUserIds(actor.userId);
        if (!children.includes(sub.studentId)) {
          return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
        }
      } else if (actor.role === 'TEACHER') {
        const batches = await getTeacherBatchIds(actor.userId);
        if (!batches.includes(sub.homework.batchId)) {
          return buildApiJson(req, limit, { error: 'Forbidden' }, 403);
        }
      }

      blobPathname = sub.blobPathname;
      fileName = sub.fileName || 'submission';
      mimeType = sub.mimeType || mimeType;
    } else {
      return buildApiJson(req, limit, { error: 'Invalid file resource kind' }, 400);
    }

    const blobRes = await getPrivateDocumentStream(blobPathname);
    if (!blobRes || blobRes.statusCode !== 200 || !blobRes.stream) {
      return buildApiJson(req, limit, { error: 'Stored file unavailable' }, 404);
    }

    return new NextResponse(blobRes.stream, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `inline; filename="${sanitizeFileName(fileName)}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to download homework file');
  }
}
