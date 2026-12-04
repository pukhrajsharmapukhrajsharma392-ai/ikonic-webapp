'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState<'loading' | 'ok' | 'err' | 'idle'>(
    token ? 'loading' : 'idle'
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch('/api/auth/verify-email', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus('ok');
          setMessage(data.message || 'Email verified successfully.');
        } else {
          setStatus('err');
          setMessage(data.error || 'Verification token invalid or expired.');
        }
      })
      .catch(() => {
        setStatus('err');
        setMessage('Failed to reach verification server.');
      });
  }, [token]);

  return (
    <div className="max-w-md w-full bg-white rounded-3xl border border-[#dce3f0] p-8 text-center shadow-sm">
      {status === 'loading' && (
        <div className="space-y-3">
          <Loader2 className="w-10 h-10 text-[#163a70] animate-spin mx-auto" />
          <h1 className="text-lg font-bold text-[#111318]">Verifying your email...</h1>
        </div>
      )}
      {status === 'ok' && (
        <div className="space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#111318]">Email Verified</h1>
          <p className="text-sm text-[#4b5565]">{message}</p>
          <Link
            href="/dashboard"
            className="inline-block px-6 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
          >
            Continue to IMS Portal
          </Link>
        </div>
      )}
      {status === 'err' && (
        <div className="space-y-4">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#111318]">Verification Failed</h1>
          <p className="text-sm text-[#4b5565]">{message}</p>
          <Link
            href="/login"
            className="inline-block px-6 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
          >
            Return to Sign In
          </Link>
        </div>
      )}
      {status === 'idle' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-[#111318]">Email Verification</h1>
          <p className="text-sm text-[#4b5565]">
            Open the verification link from your email inbox, or sign in to request a new link from your profile.
          </p>
          <Link
            href="/login"
            className="inline-block px-6 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
          >
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-sm text-[#4b5565]">Loading verification...</div>}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
