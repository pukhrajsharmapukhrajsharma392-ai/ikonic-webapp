'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, KeyRound, Mail, CheckCircle2 } from 'lucide-react';
import { PanelCard, StatusBadge, ToastBanner } from '@/components/ims/ImsPrimitives';

export default function SecurityProfilePanel({ email }: { email: string }) {
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [setupSecret, setSetupSecret] = useState<{ secret: string; otpauthUri: string } | null>(
    null
  );
  const [code, setCode] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load2fa = useCallback(async () => {
    const res = await fetch('/api/auth/2fa');
    const data = await res.json();
    if (res.ok) setTwoFactorEnabled(Boolean(data.twoFactorEnabled));
  }, []);

  useEffect(() => {
    void load2fa();
  }, [load2fa]);

  const handleInit2fa = async () => {
    const res = await fetch('/api/auth/2fa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'setup' }),
    });
    const data = await res.json();
    if (res.ok) {
      setSetupSecret(data);
    } else {
      setToast({ type: 'err', text: data.error || 'Unable to start 2FA setup.' });
    }
  };

  const handleConfirm2fa = async (action: 'enable' | 'disable') => {
    const res = await fetch('/api/auth/2fa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, code }),
    });
    const data = await res.json();
    if (res.ok) {
      setTwoFactorEnabled(Boolean(data.twoFactorEnabled));
      setSetupSecret(null);
      setCode('');
      setToast({ type: 'ok', text: data.message });
    } else {
      setToast({ type: 'err', text: data.error || 'Invalid authenticator code.' });
    }
  };

  const handleSendVerification = async () => {
    const res = await fetch('/api/auth/verify-email', { method: 'POST' });
    const data = await res.json();
    setToast({
      type: res.ok ? 'ok' : 'err',
      text: data.message || data.error || 'Verification email requested.',
    });
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelCard
          title="Account Email & Password Security"
          action={<Mail className="w-4 h-4 text-[#163a70]" />}
        >
          <div className="space-y-4 text-xs">
            <p>
              Signed in as: <strong>{email}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleSendVerification()}
                className="px-4 py-2 rounded-full bg-[#eaf0fa] text-[#163a70] font-bold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Send Verification Link
              </button>
              <Link
                href="/reset-password"
                className="px-4 py-2 rounded-full border border-[#dce3f0] font-bold"
              >
                Reset / Change Password
              </Link>
              <Link
                href="/register-profile"
                className="px-4 py-2 rounded-full border border-[#dce3f0] font-bold"
              >
                Update Encrypted Profile
              </Link>
            </div>
          </div>
        </PanelCard>

        <PanelCard
          title="Two-Factor Authentication (TOTP)"
          action={<StatusBadge status={twoFactorEnabled ? 'ENABLED' : 'OPTIONAL'} />}
        >
          {!twoFactorEnabled && !setupSecret && (
            <div className="space-y-3 text-xs">
              <p className="text-[#4b5565] dark:text-slate-400">
                Protect your Ikonic Education account with Google Authenticator or Authy 6-digit codes.
              </p>
              <button
                type="button"
                onClick={() => void handleInit2fa()}
                className="px-5 py-2.5 rounded-full bg-[#163a70] text-white font-bold inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" /> Setup 2FA Authenticator
              </button>
            </div>
          )}

          {setupSecret && (
            <div className="space-y-3 text-xs">
              <p>
                Enter this secret key in Google Authenticator / Authy:
              </p>
              <div className="p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 font-mono font-bold break-all">
                {setupSecret.secret}
              </div>
              <div className="flex gap-2">
                <input
                  value={code}
                  maxLength={6}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="px-3 py-2 rounded-xl border border-[#dce3f0] bg-white dark:bg-slate-900 font-mono"
                />
                <button
                  type="button"
                  onClick={() => void handleConfirm2fa('enable')}
                  className="px-4 py-2 rounded-full bg-emerald-600 text-white font-bold"
                >
                  Verify & Enable
                </button>
              </div>
            </div>
          )}

          {twoFactorEnabled && (
            <div className="space-y-3 text-xs">
              <p className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <ShieldCheck className="w-4 h-4" /> TOTP 2FA is actively protecting logins.
              </p>
              <div className="flex gap-2">
                <input
                  value={code}
                  maxLength={6}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter current 6-digit code"
                  className="px-3 py-2 rounded-xl border border-[#dce3f0] bg-white dark:bg-slate-900 font-mono"
                />
                <button
                  type="button"
                  onClick={() => void handleConfirm2fa('disable')}
                  className="px-4 py-2 rounded-full border border-red-200 text-red-700 font-bold"
                >
                  Disable 2FA
                </button>
              </div>
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
