import { google, type sheets_v4 } from 'googleapis';
import { decryptField } from './crypto';
import { getGoogleWorkspaceAuth } from './google-client';
import { prisma } from './prisma';

export const WORKSHEET_DEFINITIONS = {
  STUDENT: {
    sheetName: 'STUDENT DATA',
    headers: [
      'Student ID',
      'Full Name',
      'Email',
      'Phone',
      'Parent Name',
      'Parent Phone',
      'Course',
      'Batch',
      'Admission Date',
      'Enrollment Status',
      'Fee Status',
    ],
  },
  STAFF: {
    sheetName: 'STAFF DATA',
    headers: [
      'Staff ID',
      'Full Name',
      'Email',
      'Phone',
      'Designation',
      'Assigned Subjects',
      'Assigned Batches',
      'Joining Date',
      'Employment Status',
    ],
  },
  ATTENDANCE: {
    sheetName: 'ATTENDANCE DATA',
    headers: [
      'Attendance ID',
      'Student ID',
      'Student Name',
      'Batch',
      'Date',
      'Attendance Status',
      'Marked By',
    ],
  },
  FEES: {
    sheetName: 'FEES DATA',
    headers: [
      'Payment ID',
      'Student ID',
      'Student Name',
      'Course',
      'Total Fees',
      'Paid Amount',
      'Pending Amount',
      'Payment Date',
      'Payment Status',
    ],
  },
  ENQUIRY: {
    sheetName: 'ENQUIRY DATA',
    headers: [
      'Enquiry ID',
      'Student Name',
      'Phone',
      'Course Interested',
      'Enquiry Date',
      'Follow-up Date',
      'Enquiry Status',
    ],
  },
} as const;

export type SheetDatasetKey = keyof typeof WORKSHEET_DEFINITIONS;

function colIndexToLetter(indexOneBased: number): string {
  let num = indexOneBased;
  let letters = '';
  while (num > 0) {
    const mod = (num - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters || 'A';
}

function safeDecrypt(payload: string | null | undefined): string {
  if (!payload) return '';
  try {
    return decryptField(payload);
  } catch {
    return '';
  }
}

async function withRetries<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  let lastError: unknown;
  while (attempt <= maxRetries) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      attempt += 1;
      if (attempt <= maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }
  throw lastError;
}

async function ensureWorksheetExists(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  title: string,
  headers: readonly string[]
) {
  const meta = await withRetries(() =>
    sheets.spreadsheets.get({ spreadsheetId, includeGridData: false })
  );
  const existingSheets = meta.data.sheets || [];
  const exists = existingSheets.some((s) => s.properties?.title === title);

  if (!exists) {
    await withRetries(() =>
      sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title } } }],
        },
      })
    );
  }

  const endCol = colIndexToLetter(headers.length);
  const headerRange = `'${title}'!A1:${endCol}1`;
  const currentHeader = await withRetries(() =>
    sheets.spreadsheets.values.get({ spreadsheetId, range: headerRange })
  );

  const row0 = currentHeader.data.values?.[0] ?? [];
  if (row0.length === 0 || row0[0] !== headers[0]) {
    await withRetries(() =>
      sheets.spreadsheets.values.update({
        spreadsheetId,
        range: headerRange,
        valueInputOption: 'RAW',
        requestBody: { values: [Array.from(headers)] },
      })
    );
  }
}

async function upsertSheetRows(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  sheetName: string,
  headers: readonly string[],
  rows: string[][]
): Promise<number> {
  await ensureWorksheetExists(sheets, spreadsheetId, sheetName, headers);

  if (rows.length === 0) return 0;

  const existingIdsRes = await withRetries(() =>
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${sheetName}'!A:A`,
    })
  );

  const existingIdToRowNum = new Map<string, number>();
  const colA = existingIdsRes.data.values ?? [];
  colA.forEach((cellRow, idx) => {
    const key = cellRow[0]?.toString().trim();
    if (key && idx > 0) {
      existingIdToRowNum.set(key, idx + 1);
    }
  });

  const endCol = colIndexToLetter(headers.length);
  const updateData: sheets_v4.Schema$ValueRange[] = [];
  const appendRows: string[][] = [];

  for (const row of rows) {
    const primaryKey = row[0]?.trim();
    if (!primaryKey) continue;
    const rowNum = existingIdToRowNum.get(primaryKey);
    if (rowNum) {
      updateData.push({
        range: `'${sheetName}'!A${rowNum}:${endCol}${rowNum}`,
        values: [row],
      });
    } else {
      appendRows.push(row);
    }
  }

  if (updateData.length > 0) {
    await withRetries(() =>
      sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: updateData,
        },
      })
    );
  }

  if (appendRows.length > 0) {
    await withRetries(() =>
      sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `'${sheetName}'!A1:${endCol}1`,
        valueInputOption: 'USER_ENTERED',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: appendRows },
      })
    );
  }

  return rows.length;
}

export async function collectSheetRows(dataset: SheetDatasetKey): Promise<string[][]> {
  if (dataset === 'STUDENT') {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      orderBy: { createdAt: 'asc' },
      include: {
        studentProfile: {
          include: {
            parentLinks: {
              include: {
                parentProfile: {
                  include: { user: { select: { name: true } } },
                },
              },
            },
          },
        },
        enrollments: { include: { course: { select: { title: true } } } },
        batchMemberships: { include: { batch: { select: { name: true } } } },
        feeRecords: { select: { status: true } },
      },
    });

    return students.map((st) => {
      const sp = st.studentProfile;
      const primaryParent = sp?.parentLinks[0]?.parentProfile;
      const feeSummary =
        st.feeRecords.length === 0
          ? 'NO_DUES'
          : st.feeRecords.some((f) => f.status === 'OVERDUE')
          ? 'OVERDUE'
          : st.feeRecords.some((f) => f.status === 'PENDING' || f.status === 'PARTIAL')
          ? 'PENDING'
          : 'PAID';

      return [
        sp?.studentCode || st.id,
        st.name || 'Unnamed',
        st.email,
        safeDecrypt(sp?.phoneEncrypted),
        safeDecrypt(sp?.guardianNameEncrypted) || primaryParent?.user.name || '',
        safeDecrypt(sp?.guardianPhoneEncrypted) || safeDecrypt(primaryParent?.phoneEncrypted),
        st.enrollments.map((e) => e.course.title).join(', ') || sp?.targetProgram || '',
        st.batchMemberships.map((b) => b.batch.name).join(', '),
        (sp?.admissionDate ?? st.createdAt).toISOString().slice(0, 10),
        sp?.enrollmentStatus || st.enrollments[0]?.status || 'PENDING',
        feeSummary,
      ];
    });
  }

  if (dataset === 'STAFF') {
    const staff = await prisma.staffProfile.findMany({
      orderBy: { joiningDate: 'asc' },
      include: {
        user: {
          include: {
            teachingBatches: { include: { batch: { select: { name: true } } } },
            primaryBatches: { select: { name: true } },
          },
        },
      },
    });

    return staff.map((s) => {
      const batches = new Set<string>([
        ...s.user.primaryBatches.map((b) => b.name),
        ...s.user.teachingBatches.map((tb) => tb.batch.name),
      ]);
      return [
        s.staffCode,
        s.user.name || 'Unnamed',
        s.user.email,
        safeDecrypt(s.phoneEncrypted),
        s.designation,
        s.assignedSubjects,
        Array.from(batches).join(', '),
        s.joiningDate.toISOString().slice(0, 10),
        s.employmentStatus,
      ];
    });
  }

  if (dataset === 'ATTENDANCE') {
    const records = await prisma.attendanceRecord.findMany({
      orderBy: { date: 'desc' },
      take: 500,
      include: {
        batch: { select: { name: true } },
        student: {
          select: {
            id: true,
            name: true,
            studentProfile: { select: { studentCode: true } },
          },
        },
        markedBy: { select: { name: true, email: true } },
      },
    });

    return records.map((r) => [
      r.attendanceCode,
      r.student.studentProfile?.studentCode || r.student.id,
      r.student.name || 'Student',
      r.batch.name,
      r.date.toISOString().slice(0, 10),
      r.status,
      r.markedBy?.name || r.markedBy?.email || 'System',
    ]);
  }

  if (dataset === 'FEES') {
    const payments = await prisma.paymentTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            studentProfile: { select: { studentCode: true } },
          },
        },
        course: { select: { title: true } },
        feeRecord: {
          select: { title: true, totalAmount: true, paidAmount: true, pendingAmount: true },
        },
      },
    });

    return payments.map((p) => {
      const total = p.feeRecord?.totalAmount ?? p.amount;
      const paid = p.feeRecord?.paidAmount ?? (p.status === 'VERIFIED' ? p.amount : 0);
      const pending = p.feeRecord?.pendingAmount ?? Math.max(0, total - paid);
      return [
        p.receiptCode,
        p.student.studentProfile?.studentCode || p.student.id,
        p.student.name || 'Student',
        p.course?.title || p.feeRecord?.title || 'Institute Fee',
        String(total),
        String(paid),
        String(pending),
        (p.paidAt ?? p.createdAt).toISOString().slice(0, 10),
        p.status,
      ];
    });
  }

  const enquiries = await prisma.enquiry.findMany({
    orderBy: { enquiryDate: 'desc' },
    take: 500,
  });

  return enquiries.map((e) => [
    e.enquiryCode,
    e.studentName,
    safeDecrypt(e.phoneEncrypted) || `****${e.phoneLast4}`,
    e.courseInterested,
    e.enquiryDate.toISOString().slice(0, 10),
    e.followUpDate ? e.followUpDate.toISOString().slice(0, 10) : '',
    e.status,
  ]);
}

function escapeCsvCell(value: string): string {
  let normalized = value ?? '';
  // Guard against CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(normalized)) {
    normalized = `'${normalized}`;
  }
  return `"${normalized.replace(/"/g, '""')}"`;
}

export async function exportDatasetAsCsv(dataset: SheetDatasetKey): Promise<string> {
  const def = WORKSHEET_DEFINITIONS[dataset];
  const rows = await collectSheetRows(dataset);
  const allRows = [Array.from(def.headers), ...rows];
  return allRows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export async function createOrEnsureInstituteSpreadsheet(title = 'Ikonic Education IMS Master Data') {
  const { auth, config } = await getGoogleWorkspaceAuth();
  const sheets = google.sheets({ version: 'v4', auth });

  let spreadsheetId = config?.spreadsheetId;
  if (!spreadsheetId) {
    const created = await withRetries(() =>
      sheets.spreadsheets.create({
        requestBody: {
          properties: { title },
          sheets: Object.values(WORKSHEET_DEFINITIONS).map((d) => ({
            properties: { title: d.sheetName },
          })),
        },
      })
    );
    spreadsheetId = created.data.spreadsheetId || undefined;
    if (!spreadsheetId) {
      throw new Error('Failed to create Google Spreadsheet.');
    }

    await prisma.googleIntegrationConfig.upsert({
      where: { id: 'default' },
      update: { spreadsheetId },
      create: { id: 'default', spreadsheetId },
    });
  }

  for (const def of Object.values(WORKSHEET_DEFINITIONS)) {
    await ensureWorksheetExists(sheets, spreadsheetId, def.sheetName, def.headers);
  }

  return spreadsheetId;
}

export async function syncDatasetToGoogleSheet(
  dataset: SheetDatasetKey,
  options: { mode?: 'AUTO' | 'MANUAL'; triggeredById?: string } = {}
) {
  const def = WORKSHEET_DEFINITIONS[dataset];
  const mode = options.mode ?? 'MANUAL';

  try {
    const { auth, config } = await getGoogleWorkspaceAuth();
    if (!config?.spreadsheetId) {
      throw new Error(
        'No Google Spreadsheet configured yet. Initialize or paste a Spreadsheet ID in Google Sheets settings.'
      );
    }

    const sheets = google.sheets({ version: 'v4', auth });
    const rows = await collectSheetRows(dataset);
    const recordsSynced = await upsertSheetRows(
      sheets,
      config.spreadsheetId,
      def.sheetName,
      def.headers,
      rows
    );

    const log = await prisma.googleSheetSyncLog.create({
      data: {
        sheetName: def.sheetName,
        mode,
        recordsSynced,
        status: 'SUCCESS',
        triggeredById: options.triggeredById ?? null,
      },
    });

    return { ok: true as const, recordsSynced, log };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google Sheets sync failed.';
    const log = await prisma.googleSheetSyncLog.create({
      data: {
        sheetName: def.sheetName,
        mode,
        recordsSynced: 0,
        status: 'FAILED',
        errorMessage: message.slice(0, 500),
        triggeredById: options.triggeredById ?? null,
      },
    });
    return { ok: false as const, error: message, recordsSynced: 0, log };
  }
}

export async function syncAllDatasetsToGoogleSheets(options: {
  mode?: 'AUTO' | 'MANUAL';
  triggeredById?: string;
}) {
  const datasets: SheetDatasetKey[] = [
    'STUDENT',
    'STAFF',
    'ATTENDANCE',
    'FEES',
    'ENQUIRY',
  ];

  const results: Record<
    SheetDatasetKey,
    { ok: boolean; recordsSynced: number; error?: string }
  > = {
    STUDENT: { ok: false, recordsSynced: 0 },
    STAFF: { ok: false, recordsSynced: 0 },
    ATTENDANCE: { ok: false, recordsSynced: 0 },
    FEES: { ok: false, recordsSynced: 0 },
    ENQUIRY: { ok: false, recordsSynced: 0 },
  };

  for (const key of datasets) {
    const res = await syncDatasetToGoogleSheet(key, options);
    results[key] = {
      ok: res.ok,
      recordsSynced: res.recordsSynced,
      ...(res.ok ? {} : { error: res.error }),
    };
  }

  return results;
}

/**
 * Best-effort asynchronous auto-sync trigger invoked after student/staff/fee/attendance/enquiry writes.
 * Never breaks the transactional database request if Google API is offline or unconfigured.
 */
export async function triggerAutoSheetSync(dataset: SheetDatasetKey, triggeredById?: string) {
  const cfg = await prisma.googleIntegrationConfig.findUnique({
    where: { id: 'default' },
    select: { sheetsAutoSync: true, spreadsheetId: true },
  });
  if (!cfg?.sheetsAutoSync || !cfg?.spreadsheetId) return;

  await syncDatasetToGoogleSheet(dataset, { mode: 'AUTO', triggeredById }).catch(() => undefined);
}
