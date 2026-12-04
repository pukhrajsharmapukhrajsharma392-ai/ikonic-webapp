'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, HardDrive, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';

declare global {
  interface Window {
    Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: '_self' | '_blank' | '_modal';
      }) => Promise<unknown>;
    };
  }
}

async function loadCashfreeSdk(): Promise<void> {
  if (window.Cashfree) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Cashfree Checkout SDK.'));
    document.body.appendChild(script);
  });
}

export default function CourseBuyButton({
  courseId,
  courseSlug,
  courseTitle,
  priceInr,
  isLoggedIn,
  isAlreadyActive,
  hasDrivePack,
}: {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  priceInr: number;
  isLoggedIn: boolean;
  isAlreadyActive: boolean;
  hasDrivePack: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (isAlreadyActive) {
    return (
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          <CheckCircle2 className="w-4 h-4" />
          <span>Enrolled & Active</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/learn/${courseSlug}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#163a70] text-white text-xs font-bold hover:bg-[#0d2244]"
          >
            <span>Open Video Classes</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/student/course-access"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#eaf0fa] text-[#163a70] text-xs font-bold hover:bg-[#dce3f0]"
          >
            <HardDrive className="w-4 h-4" />
            <span>Drive Course Folder</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleCheckout = async () => {
    if (!isLoggedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/courses/${courseSlug}`)}`);
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Unable to start payment checkout.' });
        return;
      }

      if (data.paymentSessionId) {
        await loadCashfreeSdk();
        if (!window.Cashfree) {
          throw new Error('Cashfree SDK unavailable.');
        }
        const cf = window.Cashfree({ mode: data.environment || 'sandbox' });
        await cf.checkout({
          paymentSessionId: data.paymentSessionId,
          redirectTarget: '_self',
        });
      }
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Checkout error occurred.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOfflineRequest = async () => {
    if (!isLoggedIn) {
      router.push(`/register`);
      return;
    }
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json();
      setMsg({
        type: res.ok ? 'ok' : 'err',
        text:
          data.message ||
          data.error ||
          `Enrollment request for ${courseTitle} submitted.`,
      });
      if (res.ok) router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleCheckout}
          disabled={loading}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-sm"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShoppingBag className="w-4 h-4" />
          )}
          <span>
            {isLoggedIn
              ? `Buy Now · ₹${priceInr.toLocaleString('en-IN')}`
              : `Sign In to Purchase · ₹${priceInr.toLocaleString('en-IN')}`}
          </span>
        </button>

        <button
          type="button"
          onClick={handleOfflineRequest}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-[#dce3f0] bg-white hover:bg-[#f2f5fb] text-[#111318] text-xs font-bold transition-colors disabled:opacity-50"
        >
          <span>Request Offline Admission</span>
        </button>
      </div>

      {hasDrivePack && (
        <p className="text-[11px] text-[#4b5565] flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-[#163a70]" />
          <span>
            Verified online payment automatically shares the private Google Drive course folder to your email.
          </span>
        </p>
      )}

      {msg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
