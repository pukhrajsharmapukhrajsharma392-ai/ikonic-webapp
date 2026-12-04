'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Lock, Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

function ResetPasswordInner() {
  const params = useSearchParams();
  const token = params.get('token');

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: data.message || data.error || 'Request processed.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'err', text: 'Passwords do not match.' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: data.message || data.error || 'Reset failed.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full bg-white rounded-3xl border border-[#dce3f0] p-8 shadow-sm">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4b5565] hover:text-[#163a70] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Sign In</span>
      </Link>

      <h1 className="text-2xl font-bold text-[#111318] mb-2">
        {token ? 'Set a New Password' : 'Forgot Password'}
      </h1>
      <p className="text-xs text-[#4b5565] mb-6">
        {token
          ? 'Enter your new password below. All previous sessions will be signed out automatically.'
          : 'Enter your registered email address to receive a secure 1-hour password reset link.'}
      </p>

      {feedback && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {token ? (
        <form onSubmit={handleCompleteReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#111318] mb-1">
              New Password (min 8 chars)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#768294] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111318] mb-1">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#768294] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#163a70] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            {loading ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#111318] mb-1">
              Registered Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#768294] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#163a70] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-sm text-[#4b5565]">Loading reset form...</div>}>
        <ResetPasswordInner />
      </Suspense>
    </div>
  );
}
