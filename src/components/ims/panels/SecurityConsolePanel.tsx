'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Lock, Unlock, LogOut, RefreshCw, KeyRound } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';

interface SecurityPayload {
  failedAttemptsCount24h: number;
  suspiciousAlerts: Array<{ email: string; failedCount: number; window: string }>;
  sessionLogs: Array<{
    id: string;
    email: string | null;
    event: string;
    ipHash: string;
    isActive: boolean;
    createdAt: string;
    user: { name: string | null; role: string } | null;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    createdAt: string;
    actor: { name: string | null; email: string; role: string } | null;
  }>;
  usersSecurity: Array<{
    id: string;
    name: string | null;
    email: string;
    role: string;
    isActive: boolean;
    twoFactorEnabled: boolean;
    failedLoginCount: number;
    lockedUntil: string | null;
    lastLoginAt: string | null;
    tokenVersion: number;
  }>;
  permissionOverrides: Array<{ role: string; permission: string; allowed: boolean }>;
  allPermissions: string[];
  failedNotifications: Array<{
    id: string;
    recipientEmail: string | null;
    title: string;
    errorMessage: string | null;
  }>;
}

export default function SecurityConsolePanel() {
  const [data, setData] = useState<SecurityPayload | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/admin/security');
    const json = await res.json();
    if (res.ok) setData(json);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const runAction = async (payload: Record<string, unknown>, okMessage: string) => {
    setToast(null);
    const res = await fetch('/api/admin/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const out = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: okMessage });
      await loadData();
    } else {
      setToast({ type: 'err', text: out.error || 'Action failed.' });
    }
  };

  if (!data) {
    return <p className="text-xs text-[#768294] py-8">Loading enterprise security telemetry...</p>;
  }

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          tone="navy"
          label="Tracked User Accounts"
          value={data.usersSecurity.length}
          icon={<ShieldAlert className="w-5 h-5" />}
        />
        <StatCard
          tone={data.failedAttemptsCount24h > 5 ? 'warning' : 'success'}
          label="Failed Logins (24h)"
          value={data.failedAttemptsCount24h}
        />
        <StatCard
          tone={data.suspiciousAlerts.length > 0 ? 'warning' : 'success'}
          label="Suspicious Alerts"
          value={data.suspiciousAlerts.length}
        />
        <StatCard label="Recent Audit Events" value={data.auditLogs.length} />
      </div>

      {data.suspiciousAlerts.length > 0 && (
        <PanelCard title="Suspicious Login Activity Alerts">
          <div className="space-y-2">
            {data.suspiciousAlerts.map((a) => (
              <div
                key={a.email}
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs flex justify-between"
              >
                <span>
                  Repeated failed login attempts targeting <strong>{a.email}</strong> ({a.window})
                </span>
                <StatusBadge status={`${a.failedCount} Failed`} />
              </div>
            ))}
          </div>
        </PanelCard>
      )}

      <PanelCard title="Account Lockout, Session Revocation & 2FA Status">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                <th className="py-2 pr-3">Account</th>
                <th className="py-2 pr-3">Role / 2FA / Token v</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
              {data.usersSecurity.map((u) => {
                const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil) > new Date());
                return (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-bold">{u.name || 'User'}</p>
                      <p className="text-[11px] text-[#768294]">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 space-x-1.5">
                      <StatusBadge status={u.role} />
                      <StatusBadge status={u.twoFactorEnabled ? '2FA ON' : 'NO 2FA'} />
                      <span className="font-mono text-[11px] text-[#768294]">v{u.tokenVersion}</span>
                    </td>
                    <td className="py-2.5 pr-3 space-x-1">
                      <StatusBadge status={u.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                      {isLocked && <StatusBadge status="LOCKED" />}
                    </td>
                    <td className="py-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            { action: 'revoke_sessions', userId: u.id },
                            `Revoked all active sessions for ${u.email}.`
                          )
                        }
                        className="px-2.5 py-1 rounded-full bg-[#163a70] text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <LogOut className="w-3 h-3" /> Force Sign-Out
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            { action: 'toggle_lock', userId: u.id, lock: !isLocked },
                            isLocked ? `Unlocked ${u.email}.` : `Locked ${u.email} for 24h.`
                          )
                        }
                        className="px-2.5 py-1 rounded-full border border-[#dce3f0] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        {isLocked ? (
                          <>
                            <Unlock className="w-3 h-3 text-emerald-600" /> Unlock
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-amber-600" /> Lock 24h
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PanelCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelCard title="Recent Login & Session History">
          {data.sessionLogs.length === 0 ? (
            <EmptyState title="No Session Events" description="Login successes and failures appear here." />
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {data.sessionLogs.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-xl border border-[#dce3f0] dark:border-slate-800 text-xs flex justify-between gap-2"
                >
                  <div>
                    <p className="font-bold">{s.email || s.user?.name || 'Unknown'}</p>
                    <p className="text-[10px] font-mono text-[#768294]">
                      IP Hash: {s.ipHash.slice(0, 12)}… · {new Date(s.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={s.event} />
                </div>
              ))}
            </div>
          )}
        </PanelCard>

        <PanelCard title="Administrative Audit Trail">
          {data.auditLogs.length === 0 ? (
            <EmptyState title="No Audit Entries" description="Every admin mutation and PII view is recorded here." />
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {data.auditLogs.map((a) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded-xl border border-[#dce3f0] dark:border-slate-800 text-xs flex justify-between gap-2"
                >
                  <div>
                    <p className="font-bold">{a.action}</p>
                    <p className="text-[11px] text-[#4b5565]">
                      Actor: {a.actor?.email || 'System'} · Target: {a.targetType}:{a.targetId.slice(0, 10)}
                    </p>
                  </div>
                  <span className="text-[10px] text-[#768294] shrink-0">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
      </div>

      {data.failedNotifications.length > 0 && (
        <PanelCard title="Failed Email Delivery Retries">
          <div className="space-y-2">
            {data.failedNotifications.map((n) => (
              <div key={n.id} className="p-3 rounded-xl border border-[#dce3f0] flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold">
                    {n.title} → {n.recipientEmail}
                  </p>
                  <p className="text-red-600 text-[11px]">{n.errorMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      { action: 'retry_notification', notificationId: n.id },
                      'Retried notification delivery.'
                    )
                  }
                  className="px-3 py-1 rounded-full bg-[#163a70] text-white font-bold inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Retry Email
                </button>
              </div>
            ))}
          </div>
        </PanelCard>
      )}

      <PanelCard
        title="Staff & Portal Permission Overrides"
        subtitle="Explicitly allow or restrict granular IMS capabilities per role"
        action={<KeyRound className="w-4 h-4 text-[#163a70]" />}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {(['PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT'] as const).map((r) => (
            <div key={r} className="p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70 space-y-2 text-xs">
              <p className="font-bold text-[#163a70] dark:text-blue-400">{r} Overrides</p>
              <div className="flex flex-wrap gap-1.5">
                {data.allPermissions.slice(0, 12).map((perm) => {
                  const ov = data.permissionOverrides.find(
                    (o) => o.role === r && o.permission === perm
                  );
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() =>
                        void runAction(
                          {
                            action: 'set_permission',
                            role: r,
                            permission: perm,
                            allowed: ov ? !ov.allowed : true,
                          },
                          `Updated ${r} permission: ${perm}`
                        )
                      }
                      className={`px-2 py-0.5 rounded-full text-[10px] border ${
                        ov?.allowed === true
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : ov?.allowed === false
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white dark:bg-slate-900 border-[#dce3f0]'
                      }`}
                    >
                      {perm}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </PanelCard>
    </div>
  );
}
