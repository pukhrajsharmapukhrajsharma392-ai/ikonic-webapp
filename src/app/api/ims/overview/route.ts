import { NextRequest } from 'next/server';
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

function getTodayUtcDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function getCurrentIsoDayOfWeek(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day; // 1=Mon .. 7=Sun
}

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'ims-overview-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    const todayDate = getTodayUtcDate();
    const todayDow = getCurrentIsoDayOfWeek();

    if (actor.role === 'ADMIN' || actor.role === 'PRINCIPAL') {
      const [
        totalStudents,
        totalStaff,
        activeBatches,
        todayPresent,
        todayAbsent,
        pendingFeeAgg,
        collectedAgg,
        recentAdmissions,
        upcomingClasses,
        announcements,
        openEnquiries,
        pendingLeaves,
        driveFailedCount,
        lastSync,
        batches,
      ] = await Promise.all([
        prisma.user.count({ where: { role: 'STUDENT', isActive: true } }),
        prisma.staffProfile.count({ where: { employmentStatus: 'ACTIVE' } }),
        prisma.batch.count({ where: { status: 'ACTIVE' } }),
        prisma.attendanceRecord.count({
          where: { date: todayDate, status: { in: ['PRESENT', 'LATE'] } },
        }),
        prisma.attendanceRecord.count({
          where: { date: todayDate, status: 'ABSENT' },
        }),
        prisma.feeRecord.aggregate({
          where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
          _sum: { pendingAmount: true },
        }),
        prisma.paymentTransaction.aggregate({
          where: { status: 'VERIFIED' },
          _sum: { amount: true },
        }),
        prisma.user.findMany({
          where: { role: 'STUDENT' },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
            studentProfile: {
              select: {
                studentCode: true,
                targetProgram: true,
                preferredMode: true,
                enrollmentStatus: true,
              },
            },
          },
        }),
        prisma.timetableSlot.findMany({
          where: { dayOfWeek: todayDow, isActive: true },
          orderBy: { startTime: 'asc' },
          take: 8,
          include: {
            batch: { select: { name: true, code: true } },
            teacher: { select: { name: true } },
          },
        }),
        prisma.announcement.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { publishedBy: { select: { name: true, role: true } } },
        }),
        prisma.enquiry.count({
          where: { status: { in: ['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'FOLLOW_UP'] } },
        }),
        prisma.leaveApplication.count({ where: { status: 'PENDING' } }),
        prisma.courseDriveAccess.count({ where: { status: 'FAILED' } }),
        prisma.googleSheetSyncLog.findFirst({ orderBy: { createdAt: 'desc' } }),
        prisma.batch.findMany({
          where: { status: 'ACTIVE' },
          take: 8,
          include: {
            course: { select: { title: true } },
            _count: { select: { students: true, tests: true, attendance: true } },
          },
        }),
      ]);

      return buildApiJson(req, limit, {
        role: actor.role,
        kpis: {
          totalStudents,
          totalStaff,
          activeBatches,
          todayAttendancePresent: todayPresent,
          todayAttendanceAbsent: todayAbsent,
          todayAttendanceRate:
            todayPresent + todayAbsent > 0
              ? Math.round((todayPresent / (todayPresent + todayAbsent)) * 100)
              : 0,
          pendingFeesInr: pendingFeeAgg._sum.pendingAmount ?? 0,
          totalCollectedInr: collectedAgg._sum.amount ?? 0,
          openEnquiries,
          pendingLeaves,
          driveFailedCount,
        },
        recentAdmissions,
        upcomingClasses,
        announcements,
        lastSheetSync: lastSync,
        batchPerformance: batches.map((b) => ({
          id: b.id,
          name: b.name,
          code: b.code,
          courseTitle: b.course.title,
          studentCount: b._count.students,
          testsCount: b._count.tests,
          attendanceCount: b._count.attendance,
        })),
      });
    }

    if (actor.role === 'TEACHER') {
      const batchIds = await getTeacherBatchIds(actor.userId);
      const [
        studentCount,
        todayPresent,
        todayAbsent,
        upcomingClasses,
        pendingHomeworkCount,
        announcements,
        ptms,
      ] = await Promise.all([
        prisma.batchStudent.count({
          where: { batchId: { in: batchIds }, status: 'ACTIVE' },
        }),
        prisma.attendanceRecord.count({
          where: { batchId: { in: batchIds }, date: todayDate, status: { in: ['PRESENT', 'LATE'] } },
        }),
        prisma.attendanceRecord.count({
          where: { batchId: { in: batchIds }, date: todayDate, status: 'ABSENT' },
        }),
        prisma.timetableSlot.findMany({
          where: {
            OR: [{ teacherId: actor.userId }, { batchId: { in: batchIds } }],
            dayOfWeek: todayDow,
            isActive: true,
          },
          orderBy: { startTime: 'asc' },
          include: {
            batch: { select: { name: true, code: true } },
            teacher: { select: { name: true } },
          },
        }),
        prisma.homeworkSubmission.count({
          where: {
            status: 'SUBMITTED',
            homework: { batchId: { in: batchIds } },
          },
        }),
        prisma.announcement.findMany({
          where: { targetRole: { in: ['ALL', 'TEACHER', 'STAFF'] } },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.pTMSession.findMany({
          where: {
            OR: [{ teacherId: actor.userId }, { batchId: { in: batchIds } }],
            status: 'SCHEDULED',
          },
          orderBy: { scheduledAt: 'asc' },
          take: 5,
        }),
      ]);

      return buildApiJson(req, limit, {
        role: actor.role,
        kpis: {
          assignedBatches: batchIds.length,
          assignedStudents: studentCount,
          todayAttendancePresent: todayPresent,
          todayAttendanceAbsent: todayAbsent,
          pendingHomeworkReviews: pendingHomeworkCount,
          upcomingPtms: ptms.length,
        },
        upcomingClasses,
        announcements,
        ptms,
      });
    }

    if (actor.role === 'PARENT') {
      const childIds = await getLinkedStudentUserIds(actor.userId);
      const [children, feeAgg, pendingHw, ptms, announcements] = await Promise.all([
        prisma.user.findMany({
          where: { id: { in: childIds } },
          select: {
            id: true,
            name: true,
            email: true,
            studentProfile: {
              select: { studentCode: true, targetProgram: true, enrollmentStatus: true },
            },
            attendanceRecords: {
              take: 30,
              orderBy: { date: 'desc' },
              select: { status: true, date: true },
            },
            testMarks: {
              take: 5,
              orderBy: { createdAt: 'desc' },
              include: { test: { select: { title: true, subject: true, maxMarks: true } } },
            },
          },
        }),
        prisma.feeRecord.aggregate({
          where: {
            studentId: { in: childIds },
            status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
          },
          _sum: { pendingAmount: true },
        }),
        prisma.homework.count({
          where: {
            batch: { students: { some: { studentId: { in: childIds }, status: 'ACTIVE' } } },
            dueDate: { gte: todayDate },
          },
        }),
        prisma.pTMSession.findMany({
          where: {
            OR: [{ parentId: actor.userId }, { studentId: { in: childIds } }],
          },
          orderBy: { scheduledAt: 'asc' },
          take: 5,
        }),
        prisma.announcement.findMany({
          where: { targetRole: { in: ['ALL', 'PARENT'] } },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ]);

      return buildApiJson(req, limit, {
        role: actor.role,
        kpis: {
          linkedChildren: children.length,
          pendingFeesInr: feeAgg._sum.pendingAmount ?? 0,
          activeHomeworks: pendingHw,
          upcomingPtms: ptms.filter((p) => p.status === 'SCHEDULED').length,
        },
        children,
        ptms,
        announcements,
      });
    }

    // STUDENT overview
    const batchIds = await getStudentBatchIds(actor.userId);
    const [
      enrollments,
      attendanceRows,
      feeAgg,
      upcomingClasses,
      homeworks,
      driveGrants,
      announcements,
    ] = await Promise.all([
      prisma.enrollment.count({
        where: { userId: actor.userId, status: 'ACTIVE' },
      }),
      prisma.attendanceRecord.findMany({
        where: { studentId: actor.userId },
        orderBy: { date: 'desc' },
        take: 60,
        select: { status: true },
      }),
      prisma.feeRecord.aggregate({
        where: {
          studentId: actor.userId,
          status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
        },
        _sum: { pendingAmount: true },
      }),
      prisma.timetableSlot.findMany({
        where: { batchId: { in: batchIds }, dayOfWeek: todayDow, isActive: true },
        orderBy: { startTime: 'asc' },
        include: {
          batch: { select: { name: true } },
          teacher: { select: { name: true } },
        },
      }),
      prisma.homework.count({
        where: { batchId: { in: batchIds }, dueDate: { gte: todayDate } },
      }),
      prisma.courseDriveAccess.count({
        where: { userId: actor.userId, status: 'GRANTED' },
      }),
      prisma.announcement.findMany({
        where: {
          OR: [
            { targetRole: { in: ['ALL', 'STUDENT'] } },
            { batchId: { in: batchIds } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const presentTotal = attendanceRows.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE'
    ).length;
    const attendanceRate =
      attendanceRows.length > 0
        ? Math.round((presentTotal / attendanceRows.length) * 100)
        : 100;

    return buildApiJson(req, limit, {
      role: actor.role,
      kpis: {
        activeCourses: enrollments,
        activeBatches: batchIds.length,
        attendanceRate,
        pendingFeesInr: feeAgg._sum.pendingAmount ?? 0,
        activeHomeworks: homeworks,
        driveFoldersUnlocked: driveGrants,
      },
      upcomingClasses,
      announcements,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Unable to load dashboard overview');
  }
}
