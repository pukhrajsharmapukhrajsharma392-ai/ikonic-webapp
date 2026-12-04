import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { retryFailedNotification } from '@/lib/email';
import { ALL_PERMISSIONS, USER_ROLES } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const securityActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('revoke_sessions'),
    userId: z.string().min(1),
  }),
  z.object({
    action: z.literal('toggle_lock'),
    userId: z.string().min(1),
    lock: z.boolean(),
  }),
  z.object({
    action: z.literal('toggle_active'),
    userId: z.string().min(1),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal('set_permission'),
    role: z.enum(['PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']),
    permission: z.string().min(1),
    allowed: z.boolean(),
  }),
  z.object({
    action: z.literal('retry_notification'),
    notificationId: z.string().min(1),
  }),
]);

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-security-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    await requireRoleAndPermission(['ADMIN'], 'MANAGE_SECURITY');

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [
      sessionLogs,
      failedRecent,
      auditLogs,
      usersSecurity,
      permissionOverrides,
      failedNotifications,
    ] = await Promise.all([
      prisma.userSessionLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.userSessionLog.findMany({
        where: {
          event: { in: ['LOGIN_FAILED', 'ACCOUNT_LOCKED'] },
          createdAt: { gte: last24h },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          actor: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.user.findMany({
        orderBy: { lastLoginAt: 'desc' },
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          twoFactorEnabled: true,
          failedLoginCount: true,
          lockedUntil: true,
          lastLoginAt: true,
          tokenVersion: true,
        },
      }),
      prisma.rolePermission.findMany(),
      prisma.notificationLog.findMany({
        where: { deliveryStatus: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    // Aggregate suspicious repeated failure alerts by email in last 24h
    const failuresByEmail = new Map<string, number>();
    for (const f of failedRecent) {
      if (f.email) {
        failuresByEmail.set(f.email, (failuresByEmail.get(f.email) ?? 0) + 1);
      }
    }
    const suspiciousAlerts = Array.from(failuresByEmail.entries())
      .filter(([, count]) => count >= 3)
      .map(([email, failedCount]) => ({
        email,
        failedCount,
        window: 'Last 24 hours',
      }));

    return buildApiJson(req, limit, {
      sessionLogs,
      failedAttemptsCount24h: failedRecent.length,
      suspiciousAlerts,
      auditLogs,
      usersSecurity,
      permissionOverrides,
      allPermissions: ALL_PERMISSIONS,
      roles: USER_ROLES,
      failedNotifications,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to fetch security console data');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-security-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_SECURITY');
    const body = await req.json();
    const parsed = securityActionSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid security action' }, 400);
    }

    const d = parsed.data;
    if (d.action === 'revoke_sessions') {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: d.userId },
          data: { tokenVersion: { increment: 1 } },
        });
        await tx.userSessionLog.updateMany({
          where: { userId: d.userId, isActive: true },
          data: { isActive: false, endedAt: new Date() },
        });
        await recordAuditLog({
          actorId: actor.userId,
          action: 'ADMIN_FORCE_SESSION_REVOCATION',
          targetType: 'User',
          targetId: d.userId,
          req,
          db: tx,
        });
      });
      return buildApiJson(req, limit, { revoked: true });
    }

    if (d.action === 'toggle_lock') {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: d.userId },
          data: {
            lockedUntil: d.lock ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null,
            failedLoginCount: 0,
            ...(d.lock ? { tokenVersion: { increment: 1 } } : {}),
          },
        });
        await recordAuditLog({
          actorId: actor.userId,
          action: d.lock ? 'ADMIN_LOCK_ACCOUNT' : 'ADMIN_UNLOCK_ACCOUNT',
          targetType: 'User',
          targetId: d.userId,
          req,
          db: tx,
        });
      });
      return buildApiJson(req, limit, { updated: true });
    }

    if (d.action === 'toggle_active') {
      if (d.userId === actor.userId && !d.isActive) {
        return buildApiJson(req, limit, { error: 'You cannot deactivate your own admin account.' }, 400);
      }
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: d.userId },
          data: {
            isActive: d.isActive,
            ...(d.isActive ? {} : { tokenVersion: { increment: 1 } }),
          },
        });
        await recordAuditLog({
          actorId: actor.userId,
          action: d.isActive ? 'ADMIN_ACTIVATE_ACCOUNT' : 'ADMIN_DEACTIVATE_ACCOUNT',
          targetType: 'User',
          targetId: d.userId,
          req,
          db: tx,
        });
      });
      return buildApiJson(req, limit, { updated: true });
    }

    if (d.action === 'set_permission') {
      const updated = await prisma.rolePermission.upsert({
        where: { role_permission: { role: d.role, permission: d.permission } },
        update: { allowed: d.allowed, updatedById: actor.userId },
        create: {
          role: d.role,
          permission: d.permission,
          allowed: d.allowed,
          updatedById: actor.userId,
        },
      });
      await recordAuditLog({
        actorId: actor.userId,
        action: 'ROLE_PERMISSION_UPDATED',
        targetType: 'RolePermission',
        targetId: `${d.role}:${d.permission}`,
        metadata: { allowed: d.allowed },
        req,
      });
      return buildApiJson(req, limit, { permission: updated });
    }

    const retried = await retryFailedNotification(d.notificationId);
    return buildApiJson(req, limit, { notification: retried });
  } catch (err) {
    return handleApiError(req, limit, err, 'Security action failed');
  }
}
