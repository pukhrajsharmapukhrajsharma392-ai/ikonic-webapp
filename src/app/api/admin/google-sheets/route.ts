import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildApiJson, handleApiError } from '@/lib/api-utils';
import { recordAuditLog } from '@/lib/audit';
import { requireRoleAndPermission } from '@/lib/auth-helpers';
import { enforceCors } from '@/lib/cors';
import {
  createOrEnsureInstituteSpreadsheet,
  exportDatasetAsCsv,
  syncAllDatasetsToGoogleSheets,
  syncDatasetToGoogleSheet,
  type SheetDatasetKey,
} from '@/lib/google-sheets';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, rateLimitErrorResponse } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('init_spreadsheet'),
    title: z.string().trim().min(3).max(120).optional(),
  }),
  z.object({
    action: z.literal('sync_one'),
    dataset: z.enum(['STUDENT', 'STAFF', 'ATTENDANCE', 'FEES', 'ENQUIRY']),
  }),
  z.object({
    action: z.literal('sync_all'),
  }),
]);

export async function GET(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-sheets-get',
    maxRequests: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(
      ['ADMIN', 'PRINCIPAL'],
      'MANAGE_GOOGLE_SHEETS'
    );

    const exportKey = req.nextUrl.searchParams.get('export')?.toUpperCase() as
      | SheetDatasetKey
      | undefined;

    if (
      exportKey &&
      ['STUDENT', 'STAFF', 'ATTENDANCE', 'FEES', 'ENQUIRY'].includes(exportKey)
    ) {
      const csv = await exportDatasetAsCsv(exportKey);
      await recordAuditLog({
        actorId: actor.userId,
        action: 'GOOGLE_SHEETS_CSV_EXPORTED',
        targetType: 'GoogleSheetSyncLog',
        targetId: exportKey,
        req,
      });

      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="ikonic-${exportKey.toLowerCase()}.csv"`,
          'Cache-Control': 'private, no-store, max-age=0',
        },
      });
    }

    const [cfg, logs] = await Promise.all([
      prisma.googleIntegrationConfig.findUnique({
        where: { id: 'default' },
        select: {
          authMode: true,
          connectedEmail: true,
          oauthRefreshTokenEnc: true,
          serviceAccountEmail: true,
          spreadsheetId: true,
          sheetsAutoSync: true,
        },
      }),
      prisma.googleSheetSyncLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: { triggeredBy: { select: { name: true, email: true } } },
      }),
    ]);

    return buildApiJson(req, limit, {
      config: {
        authMode: cfg?.authMode ?? 'OAUTH',
        connectedEmail: cfg?.connectedEmail ?? null,
        oauthConnected: Boolean(cfg?.oauthRefreshTokenEnc),
        serviceAccountEmail: cfg?.serviceAccountEmail ?? null,
        spreadsheetId: cfg?.spreadsheetId ?? null,
        sheetsAutoSync: cfg?.sheetsAutoSync ?? true,
      },
      logs,
    });
  } catch (err) {
    return handleApiError(req, limit, err, 'Failed to load Google Sheets sync status');
  }
}

export async function POST(req: NextRequest) {
  const corsBlock = enforceCors(req);
  if (corsBlock) return corsBlock;

  const limit = await checkRateLimit(req, {
    bucket: 'admin-sheets-post',
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) return rateLimitErrorResponse(limit);

  try {
    const actor = await requireRoleAndPermission(['ADMIN'], 'MANAGE_GOOGLE_SHEETS');
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return buildApiJson(req, limit, { error: 'Invalid Google Sheets action' }, 400);
    }

    if (parsed.data.action === 'init_spreadsheet') {
      const spreadsheetId = await createOrEnsureInstituteSpreadsheet(parsed.data.title);
      await recordAuditLog({
        actorId: actor.userId,
        action: 'GOOGLE_SPREADSHEET_INITIALIZED',
        targetType: 'GoogleIntegrationConfig',
        targetId: 'default',
        metadata: { spreadsheetId },
        req,
      });
      return buildApiJson(req, limit, { spreadsheetId }, 201);
    }

    if (parsed.data.action === 'sync_one') {
      const result = await syncDatasetToGoogleSheet(parsed.data.dataset, {
        mode: 'MANUAL',
        triggeredById: actor.userId,
      });
      return buildApiJson(req, limit, result, result.ok ? 200 : 400);
    }

    const results = await syncAllDatasetsToGoogleSheets({
      mode: 'MANUAL',
      triggeredById: actor.userId,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: 'GOOGLE_SHEETS_SYNC_ALL',
      targetType: 'GoogleSheetSyncLog',
      targetId: 'ALL',
      metadata: results,
      req,
    });

    return buildApiJson(req, limit, { results });
  } catch (err) {
    return handleApiError(req, limit, err, 'Google Sheets operation failed');
  }
}
