import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError, parseIntPagination } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { getTeacherBatchIds, requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { dispatchNotification } from '@/lib/email';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode, normalizeIndianPhone } from '@/lib/security';

const createStudentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(3).max(250),
  guardianName: z.string().trim().max(120).optional(),
  guardianPhone: z.string().trim().max(20).optional(),
  guardianEmail: z.string().trim().email().optional().or(z.literal('')),
  targetProgram: z.string().trim().min(2).max(60).default('11th-12th-Commerce'),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']).default('OFFLINE'),
  batchId: z.string().optional(),
  courseId: z.string().optional(),
});

const patchStudentSchema = z.object({
  studentId: z.string().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
  enrollmentStatus: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED', 'ALUMNI']).optional(),
  targetProgram: z.string().trim().min(2).max(60).optional(),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']).optional(),
  batchId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-students-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER']
    );
    const { limit: pageLimit, offset } = parseIntPagination(req, 25, 100);
    const search = req.nextUrl.searchParams.get('q')?.trim() || '';

    let teacherBatchIds: string[] = [];
    if (actor.role === 'TEACHER') {
      teacherBatchIds = await getTeacherBatchIds(actor.userId);
    }

    const where = {
      role: 'STUDENT',
      ...(actor.role === 'TEACHER'
        ? {
            batchMemberships: {
              some: { batchId: { in: teacherBatchIds }, status: 'ACTIVE' },
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
              {
                studentProfile: {
                  studentCode: { contains: search, mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: pageLimit,
        skip: offset,
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          emailVerified: true,
          registrationCompleted: true,
          createdAt: true,
          studentProfile: {
            select: {
              id: true,
              studentCode: true,
              phoneLast4: true,
              targetProgram: true,
              preferredMode: true,
              admissionDate: true,
              enrollmentStatus: true,
              parentLinks: {
                include: {
                  parentProfile: {
                    include: { user: { select: { id: true, name: true, email: true } } },
                  },
                },
              },
            },
          },
          batchMemberships: {
            where: { status: 'ACTIVE' },
            include: { batch: { select: { id: true, name: true, code: true } } },
          },
          enrollments: {
            include: { course: { select: { id: true, title: true, slug: true } } },
          },
          feeRecords: {
            select: { id: true, totalAmount: true, paidAmount: true, pendingAmount: true, status: true },
          },
        },
      }),
    ]);

    const students = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      emailVerified: Boolean(u.emailVerified),
      registrationCompleted: u.registrationCompleted,
      createdAt: u.createdAt,
      studentCode: u.studentProfile?.studentCode ?? null,
      studentProfileId: u.studentProfile?.id ?? null,
      maskedPhone: u.studentProfile?.phoneLast4 ? `••••••${u.studentProfile.phoneLast4}` : null,
      targetProgram: u.studentProfile?.targetProgram ?? null,
      preferredMode: u.studentProfile?.preferredMode ?? null,
      enrollmentStatus: u.studentProfile?.enrollmentStatus ?? 'PENDING',
      admissionDate: u.studentProfile?.admissionDate ?? u.createdAt,
      hasProfile: Boolean(u.studentProfile),
      batches: u.batchMemberships.map((b) => b.batch),
      enrollments: u.enrollments.map((e) => ({
        id: e.id,
        courseId: e.courseId,
        courseTitle: e.course.title,
        status: e.status,
      })),
      parents:
        u.studentProfile?.parentLinks.map((l) => ({
          relationship: l.relationship,
          name: l.parentProfile.user.name,
          email: l.parentProfile.user.email,
        })) ?? [],
      pendingFeesInr: u.feeRecords.reduce((acc, f) => acc + f.pendingAmount, 0),
    }));

    return buildApiJson(req, limit, {
      students,
      pagination: {
        limit: pageLimit,
        offset,
        total,
        hasMore: offset + students.length < total,
      },
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to list students');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-students-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STUDENTS');
    const body = await req.json();
    const parsed = createStudentSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid student input' },
        400
      );
    }

    const d = parsed.data;
    const normalizedEmail = d.email.toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) {
      return buildApiJson(req, limit, { error: 'User with this email already exists' }, 409);
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    const studentCode = generateUniqueCode('STU');
    const phoneLast4 = normalizeIndianPhone(d.phone).slice(-4);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: d.name,
          email: normalizedEmail,
          passwordHash,
          role: 'STUDENT',
          registrationCompleted: true,
          emailVerified: new Date(),
          studentProfile: {
            create: {
              studentCode,
              phoneEncrypted: encryptField(d.phone),
              phoneLast4,
              addressEncrypted: encryptField(d.address),
              guardianNameEncrypted: d.guardianName ? encryptField(d.guardianName) : null,
              guardianPhoneEncrypted: d.guardianPhone ? encryptField(d.guardianPhone) : null,
              guardianEmail: d.guardianEmail || null,
              targetProgram: d.targetProgram,
              preferredMode: d.preferredMode,
              enrollmentStatus: 'ACTIVE',
            },
          },
        },
        select: { id: true, name: true, email: true, role: true },
      });

      if (d.batchId) {
        await tx.batchStudent.create({
          data: { batchId: d.batchId, studentId: user.id, status: 'ACTIVE' },
        });
      }
      if (d.courseId) {
        await tx.enrollment.create({
          data: { userId: user.id, courseId: d.courseId, status: 'ACTIVE' },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_CREATE_STUDENT',
        targetType: 'User',
        targetId: user.id,
        metadata: { studentCode, email: user.email, batchId: d.batchId },
        req,
        db: tx,
      });

      return user;
    });

    await dispatchNotification({
      userId: created.id,
      recipientEmail: created.email,
      eventType: 'ADMISSION',
      title: `Admission Confirmed at Ikonic Education (${studentCode})`,
      message: `Hello ${created.name}, your student account (${studentCode}) has been activated on the Ikonic Education IMS portal.`,
      channel: 'BOTH',
    }).catch(() => undefined);

    void triggerAutoSheetSync('STUDENT', actor.userId);

    return buildApiJson(req, limit, { student: { ...created, studentCode } }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create student');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-students-patch',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STUDENTS');
    const body = await req.json();
    const parsed = patchStudentSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid update payload' },
        400
      );
    }

    const d = parsed.data;
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: d.studentId },
        data: {
          ...(d.name ? { name: d.name } : {}),
          ...(d.isActive !== undefined
            ? {
                isActive: d.isActive,
                ...(d.isActive ? {} : { tokenVersion: { increment: 1 } }),
              }
            : {}),
        },
      });

      if (d.enrollmentStatus || d.targetProgram || d.preferredMode) {
        await tx.studentProfile.updateMany({
          where: { userId: d.studentId },
          data: {
            ...(d.enrollmentStatus ? { enrollmentStatus: d.enrollmentStatus } : {}),
            ...(d.targetProgram ? { targetProgram: d.targetProgram } : {}),
            ...(d.preferredMode ? { preferredMode: d.preferredMode } : {}),
          },
        });
      }

      if (d.batchId) {
        await tx.batchStudent.upsert({
          where: { batchId_studentId: { batchId: d.batchId, studentId: d.studentId } },
          update: { status: 'ACTIVE' },
          create: { batchId: d.batchId, studentId: d.studentId, status: 'ACTIVE' },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_UPDATE_STUDENT',
        targetType: 'User',
        targetId: d.studentId,
        metadata: { isActive: d.isActive, enrollmentStatus: d.enrollmentStatus, batchId: d.batchId },
        req,
        db: tx,
      });
    });

    void triggerAutoSheetSync('STUDENT', actor.userId);
    return buildApiJson(req, limit, { updated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update student');
  }
}

export async function DELETE(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-students-delete',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STUDENTS');
    const studentId = req.nextUrl.searchParams.get('studentId')?.trim();
    if (!studentId) {
      return buildApiJson(req, limit, { error: 'studentId is required' }, 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: studentId },
        data: { isActive: false, tokenVersion: { increment: 1 } },
      });
      await tx.studentProfile.updateMany({
        where: { userId: studentId },
        data: { enrollmentStatus: 'SUSPENDED' },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_DEACTIVATE_STUDENT',
        targetType: 'User',
        targetId: studentId,
        req,
        db: tx,
      });
    });

    void triggerAutoSheetSync('STUDENT', actor.userId);
    return buildApiJson(req, limit, { deactivated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to deactivate student');
  }
}
