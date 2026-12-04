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
import { dispatchNotification } from '@/lib/email';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode } from '@/lib/security';

const markAttendanceSchema = z.object({
  batchId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
        remarks: z.string().max(250).optional(),
      })
    )
    .min(1),
});

function toUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'attendance-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const { searchParams } = req.nextUrl;
    const batchId = searchParams.get('batchId')?.trim() || undefined;
    const studentIdParam = searchParams.get('studentId')?.trim() || undefined;
    const month = searchParams.get('month')?.trim() || undefined; // YYYY-MM
    const dateParam = searchParams.get('date')?.trim() || undefined;

    let dateFilter: { gte?: Date; lte?: Date; equals?: Date } | undefined;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      dateFilter = { equals: toUtcDate(dateParam) };
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split('-').map(Number);
      const start = new Date(Date.UTC(y, m - 1, 1));
      const end = new Date(Date.UTC(y, m, 0));
      dateFilter = { gte: start, lte: end };
    }

    let whereClause: Record<string, unknown> = {
      ...(batchId ? { batchId } : {}),
      ...(dateFilter ? { date: dateFilter } : {}),
    };

    if (actor.role === 'STUDENT') {
      whereClause.studentId = actor.userId;
    } else if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      if (studentIdParam) {
        await assertParentChildAccess(actor.userId, studentIdParam);
        whereClause.studentId = studentIdParam;
      } else {
        whereClause.studentId = { in: childIds };
      }
    } else if (actor.role === 'TEACHER') {
      const allowedBatchIds = await getTeacherBatchIds(actor.userId);
      if (batchId) {
        if (!allowedBatchIds.includes(batchId)) {
          return buildApiJson(req, limit, { error: 'Forbidden: Not assigned to batch' }, 403);
        }
      } else {
        whereClause.batchId = { in: allowedBatchIds };
      }
      if (studentIdParam) whereClause.studentId = studentIdParam;
    } else if (studentIdParam) {
      whereClause.studentId = studentIdParam;
    }

    const records = await prisma.attendanceRecord.findMany({
      where: whereClause,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 300,
      include: {
        batch: { select: { id: true, name: true, code: true } },
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentProfile: { select: { studentCode: true } },
          },
        },
        markedBy: { select: { name: true } },
      },
    });

    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'PRESENT').length,
      absent: records.filter((r) => r.status === 'ABSENT').length,
      late: records.filter((r) => r.status === 'LATE').length,
      excused: records.filter((r) => r.status === 'EXCUSED').length,
    };

    return buildApiJson(req, limit, { records, summary });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch attendance');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'attendance-post',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MARK_ATTENDANCE'
    );
    const body = await req.json();
    const parsed = markAttendanceSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid attendance data' },
        400
      );
    }

    const d = parsed.data;
    if (actor.role === 'TEACHER') {
      const assigned = await canTeacherAccessBatch(actor.userId, d.batchId);
      if (!assigned) {
        return buildApiJson(req, limit, { error: 'Forbidden: Batch not assigned to you' }, 403);
      }
    }

    const batch = await prisma.batch.findUnique({
      where: { id: d.batchId },
      select: { id: true, name: true },
    });
    if (!batch) {
      return buildApiJson(req, limit, { error: 'Batch not found' }, 404);
    }

    const utcDate = toUtcDate(d.date);
    const saved = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const entry of d.entries) {
        const record = await tx.attendanceRecord.upsert({
          where: {
            batchId_studentId_date: {
              batchId: d.batchId,
              studentId: entry.studentId,
              date: utcDate,
            },
          },
          update: {
            status: entry.status,
            remarks: entry.remarks || null,
            markedById: actor.userId,
          },
          create: {
            attendanceCode: generateUniqueCode('ATT'),
            batchId: d.batchId,
            studentId: entry.studentId,
            date: utcDate,
            status: entry.status,
            remarks: entry.remarks || null,
            markedById: actor.userId,
          },
        });
        results.push(record);
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ATTENDANCE_MARKED',
        targetType: 'Batch',
        targetId: d.batchId,
        metadata: { date: d.date, count: results.length },
        req,
        db: tx,
      });

      return results;
    });

    // Notify absent students and their linked parents cleanly
    const absentIds = d.entries.filter((e) => e.status === 'ABSENT').map((e) => e.studentId);
    if (absentIds.length > 0) {
      const absentStudents = await prisma.user.findMany({
        where: { id: { in: absentIds } },
        select: {
          id: true,
          name: true,
          email: true,
          studentProfile: {
            select: {
              parentLinks: {
                include: {
                  parentProfile: {
                    include: { user: { select: { id: true, email: true } } },
                  },
                },
              },
            },
          },
        },
      });

      for (const st of absentStudents) {
        await dispatchNotification({
          userId: st.id,
          recipientEmail: st.email,
          eventType: 'ATTENDANCE_ALERT',
          title: `Attendance Marked Absent — ${batch.name} (${d.date})`,
          message: `${st.name || 'Student'} was marked ABSENT in ${batch.name} on ${d.date}.`,
          channel: 'BOTH',
        }).catch(() => undefined);

        for (const link of st.studentProfile?.parentLinks ?? []) {
          await dispatchNotification({
            userId: link.parentProfile.user.id,
            recipientEmail: link.parentProfile.user.email,
            eventType: 'ATTENDANCE_ALERT',
            title: `Child Attendance Update — ${st.name} (${d.date})`,
            message: `${st.name || 'Your child'} was marked ABSENT in ${batch.name} on ${d.date}.`,
            channel: 'BOTH',
          }).catch(() => undefined);
        }
      }
    }

    void triggerAutoSheetSync('ATTENDANCE', actor.userId);
    return buildApiJson(req, limit, { savedCount: saved.length, records: saved }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to save attendance');
  }
}
