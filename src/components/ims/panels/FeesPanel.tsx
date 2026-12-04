'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee, BellRing, Plus, RotateCcw, CreditCard } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface FeeRecordRow {
  id: string;
  feeCode: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  status: string;
  lastReminderAt: string | null;
  student: { id: string; name: string | null; email: string; studentProfile: { studentCode: string | null } | null };
  course: { id: string; title: string } | null;
}

interface PaymentRow {
  id: string;
  receiptCode: string;
  provider: string;
  amount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  student: { name: string | null; email: string };
  course: { title: string } | null;
}

export default function FeesPanel({ role }: { role: UserRole }) {
  const [feeRecords, setFeeRecords] = useState<FeeRecordRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [students, setStudents] = useState<Array<{ id: string; name: string | null; email: string }>>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Assign fee
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignAmount, setAssignAmount] = useState(4999);
  const [assignDueDate, setAssignDueDate] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );

  // Manual payment amount
  const [manualAmounts, setManualAmounts] = useState<Record<string, number>>({});
  const [manualProvider, setManualProvider] = useState<'MANUAL_CASH' | 'MANUAL_UPI' | 'BANK_TRANSFER'>('MANUAL_CASH');

  const isAdmin = role === 'ADMIN';
  const isAdminOrPrincipal = role === 'ADMIN' || role === 'PRINCIPAL';

  const loadData = useCallback(async () => {
    const reqs = [fetch('/api/fees')];
    if (isAdmin) {
      reqs.push(fetch('/api/admin/students?limit=100'));
      reqs.push(fetch('/api/courses'));
    }

    const [fRes, sRes, cRes] = await Promise.all(reqs);
    const fData = await fRes.json();
    if (fRes.ok) {
      setFeeRecords(fData.feeRecords || []);
      setPayments(fData.payments || []);
    }
    if (sRes && sRes.ok) {
      const sData = await sRes.json();
      setStudents(sData.students || []);
      if (sData.students?.[0]) setAssignStudentId((p) => p || sData.students[0].id);
    }
    if (cRes && cRes.ok) {
      const cData = await cRes.json();
      setCourses(cData.courses || []);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssignFee = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/fees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'assign_fee',
        studentId: assignStudentId,
        courseId: assignCourseId || null,
        title: assignTitle,
        totalAmount: Number(assignAmount),
        dueDate: assignDueDate,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAssignTitle('');
      setToast({ type: 'ok', text: `Fee record assigned (${data.feeRecord?.feeCode}).` });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to assign fee.' });
    }
  };

  const handleManualPayment = async (rec: FeeRecordRow) => {
    const amt = manualAmounts[rec.id] ?? rec.pendingAmount;
    const res = await fetch('/api/fees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'record_payment',
        feeRecordId: rec.id,
        amount: Number(amt),
        provider: manualProvider,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({
        type: 'ok',
        text: `Payment recorded (${data.payment?.receiptCode}) and synced to FEES sheet.`,
      });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to record payment.' });
    }
  };

  const handleSendReminders = async (feeRecordId?: string) => {
    const res = await fetch('/api/fees', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feeRecordId ? { feeRecordId } : { sendBulkPending: true }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Dispatched ${data.sentCount} fee reminder(s).` });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to send reminders.' });
    }
  };

  const handlePayFeeOnline = async (feeRecordId: string) => {
    const res = await fetch('/api/payments/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feeRecordId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ type: 'err', text: data.error || 'Unable to launch Cashfree checkout.' });
      return;
    }
    if (data.paymentSessionId) {
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.onload = async () => {
        if (window.Cashfree) {
          const cf = window.Cashfree({ mode: data.environment || 'sandbox' });
          await cf.checkout({ paymentSessionId: data.paymentSessionId, redirectTarget: '_self' });
        }
      };
      document.body.appendChild(script);
    }
  };

  const handleRefundPayment = async (paymentId: string) => {
    const res = await fetch(`/api/admin/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Admin refund & enrollment cancellation' }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({
        type: 'ok',
        text: 'Payment refunded and linked Google Drive access automatically revoked.',
      });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Refund failed.' });
    }
  };

  const totalPending = feeRecords.reduce((acc, f) => acc + f.pendingAmount, 0);
  const totalCollected = payments
    .filter((p) => p.status === 'VERIFIED')
    .reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          tone="navy"
          label="Total Collected"
          value={`₹${totalCollected.toLocaleString('en-IN')}`}
          icon={<IndianRupee className="w-5 h-5" />}
        />
        <StatCard
          tone={totalPending > 0 ? 'warning' : 'success'}
          label="Pending Balance"
          value={`₹${totalPending.toLocaleString('en-IN')}`}
        />
        <StatCard label="Fee Invoices" value={feeRecords.length} />
      </div>

      {isAdmin && (
        <PanelCard title="Assign Student Fee Record">
          <form onSubmit={handleAssignFee} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select
              required
              value={assignStudentId}
              onChange={(e) => setAssignStudentId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || s.email}
                </option>
              ))}
            </select>
            <select
              value={assignCourseId}
              onChange={(e) => setAssignCourseId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="">General Tuition Fee</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <input
              required
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              placeholder="Fee Title (e.g. Q1 Tuition)"
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="number"
              required
              min={1}
              value={assignAmount}
              onChange={(e) => setAssignAmount(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                type="date"
                required
                value={assignDueDate}
                onChange={(e) => setAssignDueDate(e.target.value)}
                className="w-full px-2 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#163a70] text-white text-xs font-bold shrink-0 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Assign
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      <PanelCard
        title="Fee Records & Reminders"
        action={
          isAdminOrPrincipal ? (
            <button
              type="button"
              onClick={() => void handleSendReminders()}
              className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <BellRing className="w-3.5 h-3.5" />
              Send Pending Reminders
            </button>
          ) : null
        }
      >
        {feeRecords.length === 0 ? (
          <EmptyState title="No Fee Records" description="Assigned fee records and dues appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-2.5 pr-3">Code / Student</th>
                  <th className="py-2.5 pr-3">Fee Title</th>
                  <th className="py-2.5 pr-3">Total / Paid / Pending</th>
                  <th className="py-2.5 pr-3">Due / Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {feeRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3 pr-3">
                      <p className="font-bold">{rec.student.name || rec.student.email}</p>
                      <p className="text-[11px] font-mono text-[#768294]">{rec.feeCode}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{rec.title}</p>
                      {rec.course && <p className="text-[11px] text-[#768294]">{rec.course.title}</p>}
                    </td>
                    <td className="py-3 pr-3 font-mono">
                      ₹{rec.totalAmount} / <span className="text-emerald-700">₹{rec.paidAmount}</span> /{' '}
                      <span className="text-red-700 font-bold">₹{rec.pendingAmount}</span>
                    </td>
                    <td className="py-3 pr-3 space-y-1">
                      <p className="text-[11px]">{rec.dueDate.slice(0, 10)}</p>
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="py-3">
                      {rec.pendingAmount > 0 && isAdmin && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            max={rec.pendingAmount}
                            value={manualAmounts[rec.id] ?? rec.pendingAmount}
                            onChange={(e) =>
                              setManualAmounts((p) => ({
                                ...p,
                                [rec.id]: Number(e.target.value),
                              }))
                            }
                            className="w-20 px-2 py-1 rounded-lg border border-[#dce3f0] bg-white dark:bg-slate-900 text-[11px]"
                          />
                          <select
                            value={manualProvider}
                            onChange={(e) =>
                              setManualProvider(
                                e.target.value as 'MANUAL_CASH' | 'MANUAL_UPI' | 'BANK_TRANSFER'
                              )
                            }
                            className="px-2 py-1 rounded-lg border border-[#dce3f0] bg-white dark:bg-slate-900 text-[11px]"
                          >
                            <option value="MANUAL_CASH">Cash</option>
                            <option value="MANUAL_UPI">UPI</option>
                            <option value="BANK_TRANSFER">Bank</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleManualPayment(rec)}
                            className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                          >
                            Record Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSendReminders(rec.id)}
                            className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold"
                          >
                            Remind
                          </button>
                        </div>
                      )}
                      {rec.pendingAmount > 0 && (role === 'STUDENT' || role === 'PARENT') && (
                        <button
                          type="button"
                          onClick={() => void handlePayFeeOnline(rec.id)}
                          className="px-3.5 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Pay Online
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

      <PanelCard title="Verified Payment Receipts & Refund Controls">
        {payments.length === 0 ? (
          <EmptyState title="No Payment Transactions Yet" description="Online Cashfree and manual fee receipts appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-2.5 pr-3">Receipt</th>
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="py-2.5 pr-3">Method / Course</th>
                  <th className="py-2.5 pr-3">Amount / Status</th>
                  {isAdmin && <th className="py-2.5">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold">{p.receiptCode}</td>
                    <td className="py-2.5 pr-3">{p.student.name || p.student.email}</td>
                    <td className="py-2.5 pr-3">
                      {p.provider} {p.course ? `· ${p.course.title}` : ''}
                    </td>
                    <td className="py-2.5 pr-3 space-x-2">
                      <span className="font-bold">₹{p.amount.toLocaleString('en-IN')}</span>
                      <StatusBadge status={p.status} />
                    </td>
                    {isAdmin && (
                      <td className="py-2.5">
                        {p.status === 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => void handleRefundPayment(p.id)}
                            className="px-3 py-1 rounded-full border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Refund & Revoke Drive
                          </button>
                        )}
                      </td>
                    )}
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
