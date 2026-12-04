import { NextRequest } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import {
  createCourseDriveFolder,
  grantCourseDriveAccess,
  listDriveCourseFolders,
  mapExistingDriveFolder,
  revokeCourseDriveAccess,
} from '@/lib/google-drive';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

const driveActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_folder'),
    courseId: z.string().min(1),
    folderName: z.string().trim().min(2).max(150),
  }),
  z.object({
    action: z.literal('map_folder'),
    courseId: z.string().min(1),
    driveFolderId: z.string().trim().min(5).max(150),
  }),
  z.object({
    action: z.literal('grant_access'),
    userId: z.string().min(1),
    courseId: z.string().min(1),
    googleEmail: z.string().trim().email(),
  }),
  z.object({
    action: z.literal('retry_access'),
    accessId: z.string().min(1),
  }),
  z.object({
    action: z.literal('revoke_access'),
    userId: z.string().min(1),
    courseId: z.string().min(1),
    reason: z.string().trim().min(3).max(400),
  }),
]);

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-drive-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    await requireRoleAndPermission(['ADMIN'], 'MANAGE_GOOGLE_DRIVE');
    const includeRemoteFolders = req.nextUrl.searchParams.get('listRemote') === 'true';

    const [courses, accesses, students, cfg] = await Promise.all([
      prisma.course.findMany({
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          slug: true,
          title: true,
          priceInr: true,
          driveFolder: true,
          _count: { select: { enrollments: true, driveAccesses: true } },
        },
      }),
      prisma.courseDriveAccess.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 150,
        include: {
          user: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true } },
          payment: { select: { receiptCode: true, amount: true, status: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: 'STUDENT', isActive: true },
        orderBy: { name: 'asc' },
        take: 150,
        select: { id: true, name: true, email: true },
      }),
      prisma.googleIntegrationConfig.findUnique({
        where: { id: 'default' },
        select: {
          authMode: true,
          connectedEmail: true,
          oauthRefreshTokenEnc: true,
          serviceAccountEmail: true,
          driveRootFolderId: true,
          driveAutoGrant: true,
        },
      }),
    ]);

    let remoteFolders: Array<{ id?: string | null; name?: string | null; webViewLink?: string | null }> = [];
    let remoteError: string | null = null;
    if (includeRemoteFolders) {
      try {
        remoteFolders = await listDriveCourseFolders();
      } catch (err) {
        remoteError = err instanceof Error ? err.message : 'Unable to fetch remote Drive folders.';
      }
    }

    return buildApiJson(req, limit, {
      courses,
      accesses,
      students,
      remoteFolders,
      remoteError,
      config: {
        authMode: cfg?.authMode ?? 'OAUTH',
        connectedEmail: cfg?.connectedEmail ?? null,
        oauthConnected: Boolean(cfg?.oauthRefreshTokenEnc),
        serviceAccountEmail: cfg?.serviceAccountEmail ?? null,
        driveRootFolderId: cfg?.driveRootFolderId ?? null,
        driveAutoGrant: cfg?.driveAutoGrant ?? true,
      },
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load Google Drive management data');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-drive-post',
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_GOOGLE_DRIVE');
    const body = await req.json();
    const parsed = driveActionSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(
        req,
        limit,
        { error: parsed.error.issues[0]?.message ?? 'Invalid Drive request' },
        400
      );
    }

    const d = parsed.data;
    if (d.action === 'create_folder') {
      const folder = await createCourseDriveFolder(d.courseId, d.folderName, actor.userId);
      return buildApiJson(req, limit, { folder }, 201);
    }

    if (d.action === 'map_folder') {
      const folder = await mapExistingDriveFolder(d.courseId, d.driveFolderId, actor.userId);
      return buildApiJson(req, limit, { folder });
    }

    if (d.action === 'grant_access') {
      const access = await grantCourseDriveAccess({
        userId: d.userId,
        courseId: d.courseId,
        googleEmail: d.googleEmail,
        actorId: actor.userId,
      });
      return buildApiJson(req, limit, { access });
    }

    if (d.action === 'retry_access') {
      const existing = await prisma.courseDriveAccess.findUnique({
        where: { id: d.accessId },
      });
      if (!existing) {
        return buildApiJson(req, limit, { error: 'Drive access record not found' }, 404);
      }
      const access = await grantCourseDriveAccess({
        userId: existing.userId,
        courseId: existing.courseId,
        googleEmail: existing.googleEmail,
        paymentId: existing.paymentId,
        actorId: actor.userId,
      });
      return buildApiJson(req, limit, { access });
    }

    const revoked = await revokeCourseDriveAccess({
      userId: d.userId,
      courseId: d.courseId,
      reason: d.reason,
      actorId: actor.userId,
    });
    return buildApiJson(req, limit, { revoked });
  } catch (err) {
    return handleApiError(req, limit, err, 'Google Drive operation failed');
  }
}
