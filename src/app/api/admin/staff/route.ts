import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode, normalizeIndianPhone } from '@/lib/security';

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  role: z.enum(['TEACHER', 'PRINCIPAL', 'ADMIN']).default('TEACHER'),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().max(250).optional(),
  designation: z.string().trim().min(2).max(80).default('Faculty Member'),
  assignedSubjects: z.string().trim().min(2).max(200),
  annualLeaveQuota: z.number().int().min(0).max(60).default(12),
});

const patchStaffSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['TEACHER', 'PRINCIPAL', 'ADMIN']).optional(),
  designation: z.string().trim().min(2).max(80).optional(),
  assignedSubjects: z.string().trim().min(2).max(200).optional(),
  employmentStatus: z.enum(['ACTIVE', 'ON_LEAVE', 'INACTIVE']).optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-staff-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    await requireRoleAndPermission(['ADMIN', 'PRINCIPAL']);

    const staff = await prisma.user.findMany({
      where: { role: { in: ['TEACHER', 'PRINCIPAL', 'ADMIN'] } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        staffProfile: {
          select: {
            id: true,
            staffCode: true,
            phoneLast4: true,
            designation: true,
            assignedSubjects: true,
            joiningDate: true,
            employmentStatus: true,
            annualLeaveQuota: true,
          },
        },
        primaryBatches: { select: { id: true, name: true } },
        teachingBatches: { include: { batch: { select: { id: true, name: true } } } },
        _count: { select: { timetableSlots: true, leaveApplications: true } },
      },
    });

    return buildApiJson(req, limit, { staff });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load staff directory');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-staff-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STAFF');
    const body = await req.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid staff payload' },
        400
      );
    }

    const d = parsed.data;
    const normalizedEmail = d.email.toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) {
      return buildApiJson(req, limit, { error: 'Account with this email already exists' }, 409);
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    const staffCode = generateUniqueCode('STF');
    const phoneLast4 = normalizeIndianPhone(d.phone).slice(-4);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: d.name,
          email: normalizedEmail,
          passwordHash,
          role: d.role,
          registrationCompleted: true,
          emailVerified: new Date(),
          staffProfile: {
            create: {
              staffCode,
              phoneEncrypted: encryptField(d.phone),
              phoneLast4,
              addressEncrypted: d.address ? encryptField(d.address) : null,
              designation: d.designation,
              assignedSubjects: d.assignedSubjects,
              annualLeaveQuota: d.annualLeaveQuota,
            },
          },
        },
        select: { id: true, name: true, email: true, role: true },
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_CREATE_STAFF',
        targetType: 'User',
        targetId: user.id,
        metadata: { staffCode, role: d.role, designation: d.designation },
        req,
        db: tx,
      });

      return user;
    });

    void triggerAutoSheetSync('STAFF', actor.userId);
    return buildApiJson(req, limit, { staff: { ...created, staffCode } }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create staff profile');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-staff-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STAFF');
    const body = await req.json();
    const parsed = patchStaffSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid staff update' },
        400
      );
    }

    const d = parsed.data;
    await prisma.$transaction(async (tx) => {
      if (d.role !== undefined || d.isActive !== undefined) {
        await tx.user.update({
          where: { id: d.userId },
          data: {
            ...(d.role ? { role: d.role, tokenVersion: { increment: 1 } } : {}),
            ...(d.isActive !== undefined
              ? {
                  isActive: d.isActive,
                  ...(d.isActive ? {} : { tokenVersion: { increment: 1 } }),
                }
              : {}),
          },
        });
      }

      if (d.designation || d.assignedSubjects || d.employmentStatus) {
        await tx.staffProfile.updateMany({
          where: { userId: d.userId },
          data: {
            ...(d.designation ? { designation: d.designation } : {}),
            ...(d.assignedSubjects ? { assignedSubjects: d.assignedSubjects } : {}),
            ...(d.employmentStatus ? { employmentStatus: d.employmentStatus } : {}),
          },
        });
      }

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_UPDATE_STAFF',
        targetType: 'User',
        targetId: d.userId,
        metadata: { role: d.role, employmentStatus: d.employmentStatus, isActive: d.isActive },
        req,
        db: tx,
      });
    });

    void triggerAutoSheetSync('STAFF', actor.userId);
    return buildApiJson(req, limit, { updated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update staff member');
  }
}
