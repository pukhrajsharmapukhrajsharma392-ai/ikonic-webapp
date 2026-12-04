import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { encryptField } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { normalizeIndianPhone } from '@/lib/security';

const createParentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(8).max(20),
  occupation: z.string().trim().max(120).optional(),
  studentUserIds: z.array(z.string().min(1)).min(1, 'Link at least one student child'),
  relationship: z.enum(['FATHER', 'MOTHER', 'GUARDIAN', 'PARENT']).default('PARENT'),
});

const linkSiblingSchema = z.object({
  parentUserId: z.string().min(1),
  studentUserId: z.string().min(1),
  relationship: z.enum(['FATHER', 'MOTHER', 'GUARDIAN', 'PARENT']).default('PARENT'),
  action: z.enum(['link', 'unlink']).default('link'),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-parents-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    await requireRoleAndPermission(['ADMIN', 'PRINCIPAL']);

    const parents = await prisma.parentProfile.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, isActive: true } },
        links: {
          include: {
            studentProfile: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
      },
    });

    return buildApiJson(req, limit, {
      parents: parents.map((p) => ({
        id: p.id,
        userId: p.userId,
        name: p.user.name,
        email: p.user.email,
        isActive: p.user.isActive,
        maskedPhone: p.phoneLast4 ? `••••••${p.phoneLast4}` : null,
        occupation: p.occupation,
        children: p.links.map((l) => ({
          linkId: l.id,
          relationship: l.relationship,
          studentUserId: l.studentProfile.userId,
          studentName: l.studentProfile.user.name,
          studentCode: l.studentProfile.studentCode,
          targetProgram: l.studentProfile.targetProgram,
        })),
      })),
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to list parent accounts');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-parents-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STUDENTS');
    const body = await req.json();
    const parsed = createParentSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid parent input' },
        400
      );
    }

    const d = parsed.data;
    const normalizedEmail = d.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return buildApiJson(req, limit, { error: 'Email already registered' }, 409);
    }

    const studentProfiles = await prisma.studentProfile.findMany({
      where: { userId: { in: d.studentUserIds } },
      select: { id: true },
    });
    if (studentProfiles.length === 0) {
      return buildApiJson(req, limit, { error: 'No valid student profiles selected' }, 400);
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    const phoneLast4 = normalizeIndianPhone(d.phone).slice(-4);

    const parent = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: d.name,
          email: normalizedEmail,
          passwordHash,
          role: 'PARENT',
          registrationCompleted: true,
          emailVerified: new Date(),
          parentProfile: {
            create: {
              phoneEncrypted: encryptField(d.phone),
              phoneLast4,
              occupation: d.occupation || null,
              links: {
                create: studentProfiles.map((sp, idx) => ({
                  studentProfileId: sp.id,
                  relationship: d.relationship,
                  isPrimary: idx === 0,
                })),
              },
            },
          },
        },
        select: { id: true, name: true, email: true, role: true },
      });

      await recordAuditLog({
        actorId: actor.userId,
        action: 'ADMIN_CREATE_PARENT_AND_LINK_CHILDREN',
        targetType: 'User',
        targetId: user.id,
        metadata: { linkedCount: studentProfiles.length },
        req,
        db: tx,
      });

      return user;
    });

    return buildApiJson(req, limit, { parent }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to create parent account');
  }
}

export async function PATCH(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-parents-patch',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_STUDENTS');
    const body = await req.json();
    const parsed = linkSiblingSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid link payload' }, 400);
    }

    const d = parsed.data;
    const [parentProfile, studentProfile] = await Promise.all([
      prisma.parentProfile.findUnique({ where: { userId: d.parentUserId } }),
      prisma.studentProfile.findUnique({ where: { userId: d.studentUserId } }),
    ]);

    if (!parentProfile || !studentProfile) {
      return buildApiJson(req, limit, { error: 'Parent or student profile not found' }, 404);
    }

    if (d.action === 'unlink') {
      await prisma.parentStudentLink.deleteMany({
        where: {
          parentProfileId: parentProfile.id,
          studentProfileId: studentProfile.id,
        },
      });
    } else {
      await prisma.parentStudentLink.upsert({
        where: {
          parentProfileId_studentProfileId: {
            parentProfileId: parentProfile.id,
            studentProfileId: studentProfile.id,
          },
        },
        update: { relationship: d.relationship },
        create: {
          parentProfileId: parentProfile.id,
          studentProfileId: studentProfile.id,
          relationship: d.relationship,
        },
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: d.action === 'unlink' ? 'PARENT_UNLINK_STUDENT' : 'PARENT_LINK_SIBLING',
      targetType: 'ParentStudentLink',
      targetId: `${parentProfile.id}:${studentProfile.id}`,
      req,
    });

    return buildApiJson(req, limit, { updated: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to update sibling link');
  }
}
