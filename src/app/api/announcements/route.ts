import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import {
  getStudentBatchIds,
  requireAuthenticatedUser,
  requireRoleAndPermission,
} from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(2000),
  targetRole: z.enum(['ALL', 'STUDENT', 'PARENT', 'TEACHER', 'STAFF', 'BATCH']).default('ALL'),
  batchId: z.string().optional().nullable(),
  priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']).default('NORMAL'),
});

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'announcements-get',
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireAuthenticatedUser();
    let batchFilterIds: string[] = [];
    if (actor.role === 'STUDENT') {
      batchFilterIds = await getStudentBatchIds(actor.userId);
    }

    const whereClause =
      actor.role === 'ADMIN' || actor.role === 'PRINCIPAL'
        ? {}
        : {
            OR: [
              { targetRole: 'ALL' },
              { targetRole: actor.role },
              ...(actor.role === 'TEACHER' ? [{ targetRole: 'STAFF' }] : []),
              ...(batchFilterIds.length > 0 ? [{ batchId: { in: batchFilterIds } }] : []),
            ],
          };

    const announcements = await prisma.announcement.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        batch: { select: { id: true, name: true } },
        publishedBy: { select: { name: true, role: true } },
      },
    });

    return buildApiJson(req, limit, { announcements });
  } catch (err) {
    return handleApiError(req, limit, err, 'Unable to load announcements');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'announcements-post',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL', 'TEACHER'],
      'MANAGE_ANNOUNCEMENTS'
    );
    const body = await req.json();
    const parsed = createAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid announcement fields' },
        400
      );
    }

    const d = parsed.data;
    const created = await prisma.announcement.create({
      data: {
        title: d.title,
        message: d.message,
        targetRole: d.targetRole,
        batchId: d.batchId || null,
        priority: d.priority,
        publishedById: actor.userId,
      },
      include: {
        batch: { select: { id: true, name: true } },
        publishedBy: { select: { name: true, role: true } },
      },
    });

    // Fan out in-app notification logs to matching active users cleanly
    const targetUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        ...(d.targetRole === 'ALL'
          ? {}
          : d.targetRole === 'STAFF'
          ? { role: { in: ['TEACHER', 'PRINCIPAL', 'ADMIN'] } }
          : d.targetRole === 'BATCH' && d.batchId
          ? { batchMemberships: { some: { batchId: d.batchId, status: 'ACTIVE' } } }
          : { role: d.targetRole }),
      },
      select: { id: true },
      take: 500,
    });

    if (targetUsers.length > 0) {
      await prisma.notificationLog.createMany({
        data: targetUsers.map((u) => ({
          userId: u.id,
          eventType: 'ANNOUNCEMENT',
          title: d.title,
          message: d.message.slice(0, 300),
          channel: 'IN_APP',
          deliveryStatus: 'SENT',
        })),
      });
    }

    await recordAuditLog({
      actorId: actor.userId,
      action: 'ANNOUNCEMENT_PUBLISHED',
      targetType: 'Announcement',
      targetId: created.id,
      metadata: { targetRole: d.targetRole, notifiedCount: targetUsers.length },
      req,
    });

    return buildApiJson(req, limit, { announcement: created }, 201);
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to publish announcement');
  }
}

export async function DELETE(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'announcements-delete',
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL'],
      'MANAGE_ANNOUNCEMENTS'
    );
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return buildApiJson(req, limit, { error: 'Announcement id is required' }, 400);
    }

    await prisma.announcement.delete({ where: { id } });
    await recordAuditLog({
      actorId: actor.userId,
      action: 'ANNOUNCEMENT_DELETED',
      targetType: 'Announcement',
      targetId: id,
      req,
    });

    return buildApiJson(req, limit, { deleted: true });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to delete announcement');
  }
}
