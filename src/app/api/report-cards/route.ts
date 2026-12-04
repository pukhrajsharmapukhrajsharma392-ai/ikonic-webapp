import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  assertParentChildAccess,
  canTeacherAccessBatch,
  getLinkedStudentUserIds,
  getTeacherBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode } from '@/lib/security';

const generateReportCardSchema = z.object({
  studentId: z.string().min(1),
  batchId: z.string().optional().nullable(),
  termTitle: z.string().trim().min(2).max(120),
  teacherRemarks: z.string().trim().max(500).optional(),
  principalRemarks: z.string().trim().max(500).optional(),
});

function computeGrade(pct: number): string {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 35) return 'D';
  return 'F';
}

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'report-cards-get',
    maxRequests: 50,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const studentIdParam = req.nextUrl.searchParams.get('studentId')?.trim();

    let whereClause: Record<string, unknown> = {};
    if (actor.role === 'STUDENT') {
      whereClause = { studentId: actor.userId, published: true };
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      if (studentIdParam) {
        await assertParentChildAccess(actor.userId, studentIdParam);
        whereClause = { studentId: studentIdParam, published: true };
      } else {
        whereClause = { studentId: { in: childIds }, published: true };
      }
    } else if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      whereClause = {
        OR: [{ batchId: { in: batchIds } }, { generatedById: actor.userId }],
      };
    } else if (studentIdParam) {
      whereClause = { studentId: studentIdParam };
    }

    const reportCards = await prisma.reportCard.findMany({
      where: whereClause,
      orderBy: { generatedAt: 'desc' },
      take: 100,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentProfile: {
              select: { studentCode: true, targetProgram: true },
            },
          },
        },
        batch: {
          select: {
            id: true,
            name: true,
            course: { select: { title: true } },
          },
        },
      },
    });

    return buildApiJson(req, limit, { reportCards });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch report cards');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'report-cards-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_REPORT_CARDS'
    );
    const body = await req.json();
    const parsed = generateReportCardSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid report card payload' },
        400
      );
    }

    const d = parsed.data;
    if (actor.role === 'TEACHER' && d.batchId) {
      const ok = await canTeacherAccessBatch(actor.userId, d.batchId);
      if (!ok) return buildApiJson(req, limit, { error: 'Forbidden batch' }, 403);
    }

    const [marks, attendance] = await Promise.all([
      prisma.testMark.findMany({
        where: {
          studentId: d.studentId,
          ...(d.batchId ? { test: { batchId: d.batchId } } : {}),
        },
        include: { test: { select: { maxMarks: true } } },
      }),
      prisma.attendanceRecord.findMany({
        where: {
          studentId: d.studentId,
          ...(d.batchId ? { batchId: d.batchId } : {}),
        },
        select: { status: true },
      }),
    ]);

    const totalMarks = marks.reduce((acc, m) => acc + m.marksObtained, 0);
    const maxTotalMarks = marks.reduce((acc, m) => acc + m.test.maxMarks, 0);
    const percentage =
      maxTotalMarks > 0 ? Math.round((totalMarks / maxTotalMarks) * 1000) / 10 : 0;
    const grade = maxTotalMarks > 0 ? computeGrade(percentage) : 'N/A';

    const presentAtt = attendance.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE'
    ).length;
    const attendanceRate =
      attendance.length > 0
        ? Math.round((presentAtt / attendance.length) * 1000) / 10
        : null;

    const card = await prisma.reportCard.create({
      data: {
        reportCode: generateUniqueCode('RPT'),
        studentId: d.studentId,
        batchId: d.batchId || null,
        termTitle: d.termTitle,
        totalMarks,
        maxTotalMarks,
        percentage,
        grade,
        attendanceRate,
        teacherRemarks: d.teacherRemarks || null,
        principalRemarks: d.principalRemarks || null,
        generatedById: actor.userId,
      },
      include: {
        student: { select: { id: true, name: true, email: true } },
        batch: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'REPORT_CARD_GENERATED',
      targetType: 'ReportCard',
      targetId: card.id,
      metadata: {
        studentId: d.studentId,
        percentage,
        grade,
      },
      req,
    });

    return buildApiJson(req, limit, { reportCard: card }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to generate report card');
  }
}
