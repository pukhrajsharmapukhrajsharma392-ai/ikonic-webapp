'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, Link2, FolderPlus, RefreshCw, ShieldOff, KeyRound } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';

interface CourseFolderItem {
  id: string;
  title: string;
  priceInr: number;
  driveFolder: {
    id: string;
    driveFolderId: string;
    folderName: string;
    webViewLink: string | null;
  } | null;
  _count: { enrollments: number; driveAccesses: number };
}

interface DriveAccessRow {
  id: string;
  userId: string;
  courseId: string;
  googleEmail: string;
  driveFolderId: string;
  drivePermissionId: string | null;
  status: string;
  retryCount: number;
  lastError: string | null;
  grantedAt: string | null;
  user: { name: string | null; email: string };
  course: { title: string };
  payment: { receiptCode: string; amount: number; status: string } | null;
}

export default function GoogleDrivePanel() {
  const [courses, setCourses] = useState<CourseFolderItem[]>([]);
  const [accesses, setAccesses] = useState<DriveAccessRow[]>([]);
  const [students, setStudents] = useState<Array<{ id: string; name: string | null; email: string }>>([]);
  const [config, setConfig] = useState<{
    authMode: string;
    connectedEmail: string | null;
    oauthConnected: boolean;
    serviceAccountEmail: string | null;
    driveRootFolderId: string | null;
  } | null>(null);
  const [remoteFolders, setRemoteFolders] = useState<
    Array<{ id?: string | null; name?: string | null }>
  >([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Service Account fallback form
  const [saEmail, setSaEmail] = useState('');
  const [saKey, setSaKey] = useState('');
  const [rootFolderId, setRootFolderId] = useState('');

  // Folder map drafts
  const [folderIdDrafts, setFolderIdDrafts] = useState<Record<string, string>>({});

  // Manual Grant
  const [grantUserId, setGrantUserId] = useState('');
  const [grantCourseId, setGrantCourseId] = useState('');
  const [grantEmail, setGrantEmail] = useState('');

  const loadData = useCallback(async (withRemote = false) => {
    const res = await fetch(`/api/admin/google-drive?listRemote=${withRemote}`);
    const data = await res.json();
    if (res.ok) {
      setCourses(data.courses || []);
      setAccesses(data.accesses || []);
      setStudents(data.students || []);
      setConfig(data.config || null);
      setRootFolderId(data.config?.driveRootFolderId || '');
      if (data.students?.[0]) {
        setGrantUserId((p) => p || data.students[0].id);
        setGrantEmail((p) => p || data.students[0].email);
      }
      if (data.courses?.[0]) {
        setGrantCourseId((p) => p || data.courses[0].id);
      }
      if (data.remoteFolders) setRemoteFolders(data.remoteFolders);
      if (data.remoteError) setToast({ type: 'err', text: data.remoteError });
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const handleConnectOAuth = async () => {
    const res = await fetch('/api/integrations/google/connect?action=url');
    const data = await res.json();
    if (res.ok && data.authUrl) {
      window.location.href = data.authUrl;
    } else {
      setToast({ type: 'err', text: data.error || 'Could not generate OAuth consent URL.' });
    }
  };

  const handleSaveServiceAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/integrations/google/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authMode: saEmail && saKey ? 'SERVICE_ACCOUNT' : undefined,
        serviceAccountEmail: saEmail || undefined,
        serviceAccountPrivateKey: saKey || undefined,
        driveRootFolderId: rootFolderId || null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setSaKey('');
      setToast({ type: 'ok', text: 'Google Workspace credentials encrypted & saved.' });
      await loadData(false);
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to save Google settings.' });
    }
  };

  const handleCreateCourseFolder = async (course: CourseFolderItem) => {
    const res = await fetch('/api/admin/google-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_folder',
        courseId: course.id,
        folderName: `${course.title} — Course Pack`,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Created private Drive folder for "${course.title}".` });
      await loadData(false);
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to create Drive folder.' });
    }
  };

  const handleMapFolder = async (courseId: string) => {
    const driveFolderId = folderIdDrafts[courseId]?.trim();
    if (!driveFolderId) return;
    const res = await fetch('/api/admin/google-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'map_folder',
        courseId,
        driveFolderId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Mapped Drive folder cleanly.` });
      await loadData(false);
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to map folder.' });
    }
  };

  const handleGrantManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/google-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'grant_access',
        userId: grantUserId,
        courseId: grantCourseId,
        googleEmail: grantEmail,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({
        type: data.access?.status === 'GRANTED' ? 'ok' : 'err',
        text: `Drive permission status: ${data.access?.status}${
          data.access?.lastError ? ` — ${data.access.lastError}` : ''
        }`,
      });
      await loadData(false);
    } else {
      setToast({ type: 'err', text: data.error || 'Grant request failed.' });
    }
  };

  const handleRetry = async (accessId: string) => {
    const res = await fetch('/api/admin/google-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'retry_access', accessId }),
    });
    const data = await res.json();
    setToast({
      type: data.access?.status === 'GRANTED' ? 'ok' : 'err',
      text: `Retry result: ${data.access?.status || data.error}`,
    });
    await loadData(false);
  };

  const handleRevoke = async (row: DriveAccessRow) => {
    const res = await fetch('/api/admin/google-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'revoke_access',
        userId: row.userId,
        courseId: row.courseId,
        reason: 'Manual Admin Revocation',
      }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: `Revoked Google Drive access for ${row.googleEmail}.` });
      await loadData(false);
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <PanelCard
        title="Google Workspace Connection (Hybrid OAuth & Service Account)"
        subtitle="Strict least-privilege viewer permissions per course folder — never shares full institute Drive."
        action={
          <button
            type="button"
            onClick={() => void handleConnectOAuth()}
            className="px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Link2 className="w-3.5 h-3.5" />
            {config?.oauthConnected ? 'Reconnect Google OAuth' : 'Connect Google Workspace'}
          </button>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="text-xs space-y-2">
            <p>
              Active Mode: <StatusBadge status={config?.authMode || 'OAUTH'} />
            </p>
            <p>
              Connected OAuth Email:{' '}
              <strong>{config?.connectedEmail || 'Not connected via OAuth yet'}</strong>
            </p>
            <p>
              Service Account:{' '}
              <strong>{config?.serviceAccountEmail || 'Not configured'}</strong>
            </p>
            <button
              type="button"
              onClick={() => void loadData(true)}
              className="mt-2 px-4 py-1.5 rounded-full border border-[#dce3f0] text-xs font-bold inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Fetch Existing Drive Folders
            </button>
          </div>

          <form onSubmit={handleSaveServiceAccount} className="space-y-2.5">
            <input
              value={rootFolderId}
              onChange={(e) => setRootFolderId(e.target.value)}
              placeholder="Optional Drive Root Folder ID"
              className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs font-mono"
            />
            <input
              type="email"
              value={saEmail}
              onChange={(e) => setSaEmail(e.target.value)}
              placeholder="Optional Service Account Email"
              className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <textarea
              rows={2}
              value={saKey}
              onChange={(e) => setSaKey(e.target.value)}
              placeholder="Paste Service Account Private Key PEM (encrypted with AES-256-GCM at rest)..."
              className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#111318] text-white text-xs font-bold"
            >
              Save Workspace Config
            </button>
          </form>
        </div>
      </PanelCard>

      <PanelCard
        title="Course-to-Drive Folder Mappings"
        action={<HardDrive className="w-4 h-4 text-[#163a70]" />}
      >
        <div className="space-y-3">
          {courses.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-2xl border border-[#dce3f0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-bold text-sm">{c.title}</p>
                {c.driveFolder ? (
                  <p className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">
                    Mapped Folder: {c.driveFolder.folderName} ({c.driveFolder.driveFolderId})
                  </p>
                ) : (
                  <p className="text-amber-700 text-[11px]">Not mapped to a Google Drive folder yet</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {remoteFolders.length > 0 ? (
                  <select
                    value={folderIdDrafts[c.id] ?? c.driveFolder?.driveFolderId ?? ''}
                    onChange={(e) =>
                      setFolderIdDrafts((p) => ({ ...p, [c.id]: e.target.value }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#dce3f0] bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="">Select Drive folder...</option>
                    {remoteFolders.map((rf) => (
                      <option key={rf.id || ''} value={rf.id || ''}>
                        {rf.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={folderIdDrafts[c.id] ?? c.driveFolder?.driveFolderId ?? ''}
                    onChange={(e) =>
                      setFolderIdDrafts((p) => ({ ...p, [c.id]: e.target.value }))
                    }
                    placeholder="Paste Drive Folder ID"
                    className="px-2.5 py-1.5 rounded-lg border border-[#dce3f0] bg-[#f4f6fa] dark:bg-slate-800 text-xs font-mono"
                  />
                )}
                <button
                  type="button"
                  onClick={() => void handleMapFolder(c.id)}
                  className="px-3 py-1.5 rounded-full border border-[#dce3f0] font-bold"
                >
                  Map ID
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateCourseFolder(c)}
                  className="px-3 py-1.5 rounded-full bg-[#163a70] text-white font-bold inline-flex items-center gap-1"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> Create New
                </button>
              </div>
            </div>
          ))}
        </div>
      </PanelCard>

      <PanelCard
        title="Manual Course Drive Access Grant (Admin Override)"
        action={<KeyRound className="w-4 h-4 text-[#163a70]" />}
      >
        <form onSubmit={handleGrantManual} className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <select
            value={grantUserId}
            onChange={(e) => {
              const uid = e.target.value;
              setGrantUserId(uid);
              const found = students.find((s) => s.id === uid);
              if (found) setGrantEmail(found.email);
            }}
            className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || s.email}
              </option>
            ))}
          </select>
          <select
            value={grantCourseId}
            onChange={(e) => setGrantCourseId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <input
            type="email"
            required
            value={grantEmail}
            onChange={(e) => setGrantEmail(e.target.value)}
            placeholder="Student Google Account Email"
            className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold"
          >
            Grant Viewer Permission
          </button>
        </form>
      </PanelCard>

      <PanelCard title="Google Drive Course Access History & Retries">
        {accesses.length === 0 ? (
          <EmptyState
            title="No Drive Permissions Granted Yet"
            description="When a verified Cashfree payment completes (or Admin grants manually), Drive access logs appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-2 pr-3">Student / Google Email</th>
                  <th className="py-2 pr-3">Course / Payment</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {accesses.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-bold">{a.user.name || a.user.email}</p>
                      <p className="text-[11px] font-mono text-[#768294]">{a.googleEmail}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold">{a.course.title}</p>
                      {a.payment && (
                        <p className="text-[11px] text-[#768294]">
                          Receipt: {a.payment.receiptCode} (₹{a.payment.amount})
                        </p>
                      )}
                      {a.lastError && <p className="text-[10px] text-red-600">{a.lastError}</p>}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-2.5 flex flex-wrap gap-1.5">
                      {(a.status === 'FAILED' || a.status === 'PENDING' || a.status === 'REVOKED') && (
                        <button
                          type="button"
                          onClick={() => void handleRetry(a.id)}
                          className="px-3 py-1 rounded-full bg-[#163a70] text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" /> Retry
                        </button>
                      )}
                      {a.status === 'GRANTED' && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(a)}
                          className="px-3 py-1 rounded-full border border-red-200 text-red-700 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <ShieldOff className="w-3 h-3" /> Revoke
                        </button>
                      )}
                    </td>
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
