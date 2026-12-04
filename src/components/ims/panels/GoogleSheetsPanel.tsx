'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, RefreshCw, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';

const SHEETS: Array<{ key: 'STUDENT' | 'STAFF' | 'ATTENDANCE' | 'FEES' | 'ENQUIRY'; label: string }> = [
  { key: 'STUDENT', label: 'STUDENT DATA' },
  { key: 'STAFF', label: 'STAFF DATA' },
  { key: 'ATTENDANCE', label: 'ATTENDANCE DATA' },
  { key: 'FEES', label: 'FEES DATA' },
  { key: 'ENQUIRY', label: 'ENQUIRY DATA' },
];

export default function GoogleSheetsPanel() {
  const [config, setConfig] = useState<{
    authMode: string;
    connectedEmail: string | null;
    oauthConnected: boolean;
    serviceAccountEmail: string | null;
    spreadsheetId: string | null;
    sheetsAutoSync: boolean;
  } | null>(null);
  const [logs, setLogs] = useState<
    Array<{
      id: string;
      sheetName: string;
      mode: string;
      recordsSynced: number;
      status: string;
      errorMessage: string | null;
      createdAt: string;
    }>
  >([]);
  const [spreadsheetIdInput, setSpreadsheetIdInput] = useState('');
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    const res = await fetch('/api/admin/google-sheets');
    const data = await res.json();
    if (res.ok) {
      setConfig(data.config);
      setSpreadsheetIdInput(data.config?.spreadsheetId || '');
      setLogs(data.logs || []);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSaveSpreadsheetId = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/integrations/google/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spreadsheetId: spreadsheetIdInput.trim() || null }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Google Spreadsheet ID saved.' });
      await loadStatus();
    }
  };

  const handleInitSpreadsheet = async () => {
    setSyncingKey('INIT');
    try {
      const res = await fetch('/api/admin/google-sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'init_spreadsheet' }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: 'ok',
          text: `Master Spreadsheet initialized with all 5 worksheets (${data.spreadsheetId}).`,
        });
        await loadStatus();
      } else {
        setToast({ type: 'err', text: data.error || 'Failed to create Google Spreadsheet.' });
      }
    } finally {
      setSyncingKey(null);
    }
  };

  const handleSync = async (dataset?: 'STUDENT' | 'STAFF' | 'ATTENDANCE' | 'FEES' | 'ENQUIRY') => {
    setSyncingKey(dataset || 'ALL');
    setToast(null);
    try {
      const res = await fetch('/api/admin/google-sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          dataset ? { action: 'sync_one', dataset } : { action: 'sync_all' }
        ),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: 'ok',
          text: dataset
            ? `Synced ${dataset} DATA (${data.recordsSynced} unique rows upserted).`
            : 'Completed full 5-tab Google Sheets synchronization.',
        });
        await loadStatus();
      } else {
        setToast({ type: 'err', text: data.error || 'Google Sheets sync failed.' });
      }
    } finally {
      setSyncingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <PanelCard
        title="Google Sheets Administrative Reporting Layer"
        subtitle="Transactional DB remains source of truth; Sheets sync upserts deduplicated records by unique ID."
        action={
          <button
            type="button"
            disabled={syncingKey !== null}
            onClick={() => void handleSync()}
            className="px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingKey === 'ALL' ? 'animate-spin' : ''}`} />
            <span>{syncingKey === 'ALL' ? 'Syncing All...' : 'Sync All 5 Sheets Now'}</span>
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="text-xs space-y-1.5">
            <p className="flex items-center gap-1.5">
              {config?.oauthConnected || config?.serviceAccountEmail ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600" />
              )}
              <span>
                Google Auth:{' '}
                <strong>
                  {config?.oauthConnected
                    ? `OAuth Connected (${config.connectedEmail})`
                    : config?.serviceAccountEmail
                    ? `Service Account (${config.serviceAccountEmail})`
                    : 'Not Connected Yet'}
                </strong>
              </span>
            </p>
            <p className="text-[#4b5565] dark:text-slate-400">
              Configure Google OAuth or Service Account in{' '}
              <a href="/admin/google-drive" className="text-[#163a70] font-bold underline">
                Google Drive & Workspace Settings
              </a>
              .
            </p>
          </div>

          <form onSubmit={handleSaveSpreadsheetId} className="flex flex-wrap gap-2">
            <input
              value={spreadsheetIdInput}
              onChange={(e) => setSpreadsheetIdInput(e.target.value)}
              placeholder="Google Spreadsheet ID"
              className="flex-1 px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl border border-[#dce3f0] text-xs font-bold"
            >
              Save ID
            </button>
            <button
              type="button"
              disabled={syncingKey !== null}
              onClick={() => void handleInitSpreadsheet()}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
            >
              Auto-Create Master Sheet
            </button>
          </form>
        </div>
      </PanelCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {SHEETS.map((s) => (
          <PanelCard key={s.key} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <FileSpreadsheet className="w-5 h-5 text-[#163a70]" />
              <span className="text-[10px] font-bold text-[#768294]">{s.key}</span>
            </div>
            <p className="text-sm font-bold">{s.label}</p>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={syncingKey !== null}
                onClick={() => void handleSync(s.key)}
                className="w-full py-1.5 rounded-full bg-[#163a70] text-white text-[11px] font-bold disabled:opacity-50"
              >
                {syncingKey === s.key ? 'Syncing...' : 'Sync Now'}
              </button>
              <a
                href={`/api/admin/google-sheets?export=${s.key}`}
                className="w-full py-1.5 rounded-full border border-[#dce3f0] dark:border-slate-700 text-center text-[11px] font-semibold inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3 h-3" /> Export CSV
              </a>
            </div>
          </PanelCard>
        ))}
      </div>

      <PanelCard title="Synchronization History & Status">
        {logs.length === 0 ? (
          <EmptyState title="No Sync Runs Yet" description="Manual and automated worksheet sync logs appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Worksheet</th>
                  <th className="py-2 pr-3">Mode / Rows</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 font-mono">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-bold">{l.sheetName}</td>
                    <td className="py-2 pr-3">
                      {l.mode} · {l.recordsSynced} rows
                    </td>
                    <td className="py-2 pr-3">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="py-2 text-red-600">{l.errorMessage || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PanelCard>
    </div>
  );
}
