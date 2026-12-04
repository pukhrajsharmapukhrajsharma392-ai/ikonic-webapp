import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  assertParentChildAccess,
  canTeacherAccessBatch,
  getLinkedStudentUserIds,
  getStudentBatchIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createTestSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subject: z.string().trim().min(2).max(100),
  batchId: z.string().min(1),
  maxMarks: z.number().positive().max(1000),
  passingMarks: z.number().min(0).max(1000),
  examDate: z.string().min(4),
});

const enterMarksSchema = z.object({
  testId: z.string().min(1),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        marksObtained: z.number().min(0),
        status: z.enum(['PRESENT', 'ABSENT']).default('PRESENT'),
        remarks: z.string().max(250).optional(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'tests-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const batchIdParam = req.nextUrl.searchParams.get('batchId')?.trim() || undefined;
    const studentIdParam = req.nextUrl.searchParams.get('studentId')?.trim() || undefined;

    let whereClause: Record<string, unknown> = batchIdParam ? { batchId: batchIdParam } : {};
    let marksWhere: Record<string, unknown> | undefined;

    if (actor.role === 'STUDENT') {
      const batchIds = await getStudentBatchIds(actor.userId);
      whereClause = { batchId: { in: batchIds } };
      marksWhere = { studentId: actor.userId };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      if (studentIdParam) {
        await assertParentChildAccess(actor.userId, studentIdParam);
        marksWhere = { studentId: studentIdParam };
      } else {
        marksWhere = { studentId: { in: childIds } };
      }
      const childBatches = await prisma.batchStudent.findMany({
        where: { studentId: { in: childIds }, status: 'ACTIVE' },
        select: { batchId: true },
      });
      whereClause = { batchId: { in: childBatches.map((b) => b.batchId) } };
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      if (batchIdParam && !batchIds.includes(batchIdParam)) {
        return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
      }
      whereClause = { batchId: batchIdParam ? batchIdParam : { in: batchIds } };
    }

    const tests = await prisma.testExam.findMany({
      where: whereClause,
      orderBy: { examDate: 'desc' },
      take: 100,
      include: {
        batch: { select: { id: true, name: true, code: true } },
        marks: {
          ...(marksWhere ? { where: marksWhere } : {}),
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

    return buildApiJson(req, limit, { tests });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch tests & marks');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'tests-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_TESTS_MARKS'
    );
    const body = await req.json();
    const parsed = createTestSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid test input' },
        400
      );
    }

    const d = parsed.data;
    if (d.passingMarks > d.maxMarks) {
      return buildApiJson(
        req,
        limit,
        { error: 'Passing marks cannot exceed max marks.' },
        400
      );
    }

    if (actor.role === 'TEACHER') {
      const ok = await canTeacherAccessBatch(actor.userId, d.batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    const test = await prisma.testExam.create({
      data: {
        title: d.title,
        subject: d.subject,
        batchId: d.batchId,
        maxMarks: d.maxMarks,
        passingMarks: d.passingMarks,
        examDate: new Date(d.examDate),
        createdById: actor.userId,
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'TEST_CREATED',
      targetType: 'TestExam',
      targetId: test.id,
      metadata: { batchId: d.batchId, title: test.title },
      req,
    });

    return buildApiJson(req, limit, { test }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create test');
  }
}

export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'tests-marks-put',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_TESTS_MARKS'
    );
    const body = await req.json();
    const parsed = enterMarksSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid marks entries' },
        400
      );
    }

    const test = await prisma.testExam.findUnique({
      where: { id: parsed.data.testId },
      select: { id: true, batchId: true, maxMarks: true },
    });
    if (!test) return buildApiJson(req, limit, { error: 'Test not found' }, 404);

    if (actor.role === 'TEACHER') {
      const ok = await canTeacherAccessBatch(actor.userId, test.batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    for (const entry of parsed.data.entries) {
      if (entry.marksObtained > test.maxMarks) {
        return buildApiJson(
          req,
          limit,
          { error: `Marks cannot exceed test maximum (${test.maxMarks}).` },
          400
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const entry of parsed.data.entries) {
        await tx.testMark.upsert({
          where: {
            testId_studentId: { testId: test.id, studentId: entry.studentId },
          },
          update: {
            marksObtained: entry.status === 'ABSENT' ? 0 : entry.marksObtained,
            status: entry.status,
            remarks: entry.remarks || null,
            enteredById: actor.userId,
          },
          create: {
            testId: test.id,
            studentId: entry.studentId,
            marksObtained: entry.status === 'ABSENT' ? 0 : entry.marksObtained,
            status: entry.status,
            remarks: entry.remarks || null,
            enteredById: actor.userId,
          },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'TEST_MARKS_SAVED',
        targetType: 'TestExam',
        targetId: test.id,
        metadata: { entriesCount: parsed.data.entries.length },
        req,
        db: tx,
      });
    });

    return buildApiJson(req, limit, { savedCount: parsed.data.entries.length });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to save student marks');
  }
}
