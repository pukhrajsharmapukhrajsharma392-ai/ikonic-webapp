import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { decryptField, encryptField } from '@/lib/crypto';
import { triggerAutoSheetSync } from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { applyRateLimitHeaders, checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';
import { generateUniqueCode, normalizeIndianPhone } from '@/lib/security';

const profileSchema = z.object({
  name: z.string().min(2, 'Name is required').max(100),
  phone: z.string().min(8, 'Valid phone number is required').max(20),
  address: z.string().min(5, 'Address is required').max(250),
  guardianName: z.string().max(100).optional(),
  targetProgram: z.enum([
    '11th-12th-Commerce',
    '11th-12th-Arts',
    'BBA',
    'BE',
    'CA',
    'Commerce',
    'Accounts',
    'IP-CS',
    'English',
  ]),
  preferredMode: z.enum(['OFFLINE', 'ONLINE', 'BOTH']),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'profile-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return applyRateLimitHeaders(
      withNoStoreHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json({ error: 'Authentication required' }, { status: 401 })
        )
      ),
      limit
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { studentProfile: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const profile = user.studentProfile
    ? {
        phone: decryptField(user.studentProfile.phoneEncrypted),
        address: decryptField(user.studentProfile.addressEncrypted),
        guardianName: decryptField(user.studentProfile.guardianNameEncrypted),
        targetProgram: user.studentProfile.targetProgram,
        preferredMode: user.studentProfile.preferredMode,
      }
    : null;

  return applyRateLimitHeaders(
    withNoStoreHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            registrationCompleted: user.registrationCompleted,
          },
          profile,
        })
      )
    ),
    limit
  );
}

export async function PUT(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'profile-put',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return applyRateLimitHeaders(
      withNoStoreHeaders(
        attachCorsHeaders(
          req,
          NextResponse.json({ error: 'Authentication required' }, { status: 401 })
        )
      ),
      limit
    );
  }

  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return applyRateLimitHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? 'Invalid profile fields' },
          { status: 400 }
        )
      ),
      limit
    );
  }

  const data = parsed.data;
  const cleanPhone = normalizeIndianPhone(data.phone);
  const phoneLast4 = cleanPhone.slice(-4);
  const encryptedPhone = encryptField(data.phone);
  const encryptedAddress = encryptField(data.address);
  const encryptedGuardian = data.guardianName?.trim()
    ? encryptField(data.guardianName)
    : null;

  await prisma.$transaction(async (tx) => {
    const existingProfile = await tx.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: { studentCode: true },
    });

    await tx.user.update({
      where: { id: session.user.id },
      data: {
        name: data.name.trim(),
        registrationCompleted: true,
      },
    });

    await tx.studentProfile.upsert({
      where: { userId: session.user.id },
      update: {
        ...(existingProfile?.studentCode ? {} : { studentCode: generateUniqueCode('STU') }),
        phoneEncrypted: encryptedPhone,
        phoneLast4,
        addressEncrypted: encryptedAddress,
        guardianNameEncrypted: encryptedGuardian,
        targetProgram: data.targetProgram,
        preferredMode: data.preferredMode,
      },
      create: {
        userId: session.user.id,
        studentCode: generateUniqueCode('STU'),
        phoneEncrypted: encryptedPhone,
        phoneLast4,
        addressEncrypted: encryptedAddress,
        guardianNameEncrypted: encryptedGuardian,
        targetProgram: data.targetProgram,
        preferredMode: data.preferredMode,
      },
    });

    const targetCourse = await tx.course.findFirst({
      where: { slug: data.targetProgram.toLowerCase(), published: true },
    });
    if (targetCourse) {
      await tx.enrollment.upsert({
        where: {
          userId_courseId: {
            userId: session.user.id,
            courseId: targetCourse.id,
          },
        },
        update: {},
        create: {
          userId: session.user.id,
          courseId: targetCourse.id,
          status: 'PENDING',
        },
      });
    }
  });

  void triggerAutoSheetSync('STUDENT', session.user.id);

  return applyRateLimitHeaders(
    withNoStoreHeaders(
      attachCorsHeaders(
        req,
        NextResponse.json({
          message: 'Student profile saved securely.',
          registrationCompleted: true,
        })
      )
    ),
    limit
  );
}
