import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { recordAuditLog, withNoStoreHeaders } from '@/lib/audit';
import { authOptions } from '@/lib/auth';
import { attachCorsHeaders, enforceCors } from '@/lib/cors';
import { decryptField, maskSensitiveValue } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitErrorResponse,
  type RateLimitResult,
} from '@/lib/rate-limit';

function piiJson(
  req: NextRequest,
  limit: RateLimitResult,
  body: unknown,
  status = 200
) {
  return applyRateLimitHeaders(
    withNoStoreHeaders(attachCorsHeaders(req, NextResponse.json(body, { status }))),
    limit
  );
}

/**
 * Targeted per-student PII decryption endpoint for authenticated Administrators.
 * Every access is persisted in AuditLog with a salted IP hash and strict no-store cache headers.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { studentId: string } }
) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-student-pii-get',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.revoked) {
    return piiJson(req, limit, { error: 'Authentication required' }, 401);
  }
  if (session.user.role !== 'ADMIN') {
    return piiJson(req, limit, { error: 'Forbidden: Admin access only' }, 403);
  }

  const studentId = params.studentId?.trim();
  if (!studentId || studentId.length > 100) {
    return piiJson(req, limit, { error: 'Invalid studentId' }, 400);
  }

  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      role: true,
      name: true,
      email: true,
      studentProfile: {
        select: {
          id: true,
          phoneEncrypted: true,
          addressEncrypted: true,
          guardianNameEncrypted: true,
          targetProgram: true,
          preferredMode: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!student || student.role !== 'STUDENT') {
    return piiJson(req, limit, { error: 'Student not found' }, 404);
  }

  const rawPhone = student.studentProfile
    ? decryptField(student.studentProfile.phoneEncrypted)
    : '';
  const rawAddress = student.studentProfile
    ? decryptField(student.studentProfile.addressEncrypted)
    : '';
  const rawGuardianName = student.studentProfile
    ? decryptField(student.studentProfile.guardianNameEncrypted)
    : '';

  await recordAuditLog({
    actorId: session.user.id,
    action: 'ADMIN_VIEW_PII',
    targetType: 'StudentProfile',
    targetId: student.studentProfile?.id ?? student.id,
    metadata: {
      studentId: student.id,
      studentEmail: student.email,
      hasProfile: Boolean(student.studentProfile),
    },
    req,
  });

  return piiJson(req, limit, {
    studentId: student.id,
    name: student.name,
    email: student.email,
    pii: student.studentProfile
      ? {
          phone: rawPhone || null,
          maskedPhone: rawPhone ? maskSensitiveValue(rawPhone) : null,
          address: rawAddress || null,
          guardianName: rawGuardianName || null,
          targetProgram: student.studentProfile.targetProgram,
          preferredMode: student.studentProfile.preferredMode,
          updatedAt: student.studentProfile.updatedAt,
        }
      : null,
  });
}
