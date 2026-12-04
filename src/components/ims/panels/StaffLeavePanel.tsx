'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, CalendarX2, ArrowLeftRight } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface StaffRow {
  id: string;
  name: string | null;
  email: string;
  role: string;
  isActive: boolean;
  staffProfile: {
    staffCode: string;
    phoneLast4: string | null;
    designation: string;
    assignedSubjects: string;
    employmentStatus: string;
    annualLeaveQuota: number;
  } | null;
}

interface LeaveRow {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  reviewNote: string | null;
  staffUser: { id: string; name: string | null; email: string };
}

interface SlotOption {
  id: string;
  subject: string;
  dayOfWeek: number;
  startTime: string;
  batch: { name: string };
  teacher: { id: string; name: string | null } | null;
}

export default function StaffLeavePanel({ role }: { role: UserRole }) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [substitutions, setSubstitutions] = useState<
    Array<{
      id: string;
      date: string;
      timetableSlot: { subject: string; startTime: string; batch: { name: string } };
      originalTeacher: { name: string | null };
      substituteTeacher: { name: string | null };
    }>
  >([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add staff form
  const [showAdd, setShowAdd] = useState(false);
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPass, setSPass] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sRole, setSRole] = useState<'TEACHER' | 'PRINCIPAL' | 'ADMIN'>('TEACHER');
  const [sDesignation, setSDesignation] = useState('Senior Faculty');
  const [sSubjects, setSSubjects] = useState('Accounts, Business Studies');

  // Leave Application form (Teacher/Staff)
  const [leaveType, setLeaveType] = useState('CASUAL');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  // Substitute Assignment
  const [subSlotId, setSubSlotId] = useState('');
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [subTeacherId, setSubTeacherId] = useState('');

  const isAdminOrPrincipal = role === 'ADMIN' || role === 'PRINCIPAL';

  const loadAll = useCallback(async () => {
    const reqs = [fetch('/api/leave'), fetch('/api/timetable')];
    if (isAdminOrPrincipal) reqs.push(fetch('/api/admin/staff'));

    const [lRes, tRes, sRes] = await Promise.all(reqs);
    const lData = await lRes.json();
    const tData = await tRes.json();
    if (lRes.ok) {
      setLeaves(lData.leaves || []);
      setSubstitutions(lData.substitutions || []);
    }
    if (tRes.ok) {
      setSlots(tData.slots || []);
    }
    if (sRes && sRes.ok) {
      const sData = await sRes.json();
      setStaff(sData.staff || []);
    }
  }, [isAdminOrPrincipal]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: sName,
        email: sEmail,
        password: sPass,
        phone: sPhone,
        role: sRole,
        designation: sDesignation,
        assignedSubjects: sSubjects,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Staff added (${data.staff?.staffCode}).` });
      setShowAdd(false);
      setSName('');
      setSEmail('');
      setSPass('');
      setSPhone('');
      await loadAll();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to add staff.' });
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leaveType, startDate, endDate, reason }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: 'Leave application submitted for review.' });
      setReason('');
      await loadAll();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to apply for leave.' });
    }
  };

  const handleReviewLeave = async (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    const res = await fetch('/api/leave', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leaveId, status }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: `Leave ${status.toLowerCase()}.` });
      await loadAll();
    }
  };

  const handleAssignSubstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    const slot = slots.find((s) => s.id === subSlotId);
    if (!slot || !slot.teacher || !subTeacherId) return;
    const res = await fetch('/api/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'assign_substitute',
        timetableSlotId: slot.id,
        date: subDate,
        originalTeacherId: slot.teacher.id,
        substituteTeacherId: subTeacherId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: 'Substitute teacher assigned.' });
      await loadAll();
    } else {
      setToast({ type: 'err', text: data.error || 'Unable to assign substitute.' });
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {role === 'ADMIN' && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-5 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Staff / Teacher / Principal
          </button>
        </div>
      )}

      {showAdd && role === 'ADMIN' && (
        <PanelCard title="Add Institute Staff Account">
          <form onSubmit={handleAddStaff} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="Full Name"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="email"
              required
              value={sEmail}
              onChange={(e) => setSEmail(e.target.value)}
              placeholder="Staff Email"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              value={sPass}
              onChange={(e) => setSPass(e.target.value)}
              placeholder="Password (min 8 chars)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              required
              value={sPhone}
              onChange={(e) => setSPhone(e.target.value)}
              placeholder="Phone"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              value={sRole}
              onChange={(e) => setSRole(e.target.value as 'TEACHER' | 'PRINCIPAL' | 'ADMIN')}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="TEACHER">Teacher / Faculty</option>
              <option value="PRINCIPAL">Principal</option>
              <option value="ADMIN">Administrator</option>
            </select>
            <input
              required
              value={sDesignation}
              onChange={(e) => setSDesignation(e.target.value)}
              placeholder="Designation"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              required
              value={sSubjects}
              onChange={(e) => setSSubjects(e.target.value)}
              placeholder="Assigned Subjects (e.g. Accounts, Economics)"
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
            >
              Create Staff Profile
            </button>
          </form>
        </PanelCard>
      )}

      {isAdminOrPrincipal && (
        <PanelCard title={`Institute Staff Directory (${staff.length})`}>
          {staff.length === 0 ? (
            <EmptyState title="No Staff Profiles" description="Add teachers or principal accounts above." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                    <th className="py-2.5 pr-3">Code / Name</th>
                    <th className="py-2.5 pr-3">Role / Designation</th>
                    <th className="py-2.5 pr-3">Subjects</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                  {staff.map((st) => (
                    <tr key={st.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold">{st.name || st.email}</p>
                        <p className="text-[11px] text-[#768294]">
                          {st.staffProfile?.staffCode || 'Admin'} · {st.email}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={st.role} />{' '}
                        <span className="ml-1 text-[#4b5565] dark:text-slate-400">
                          {st.staffProfile?.designation || ''}
                        </span>
                      </td>
                      <td className="py-3 pr-3">{st.staffProfile?.assignedSubjects || 'Management'}</td>
                      <td className="py-3">
                        <StatusBadge status={st.staffProfile?.employmentStatus || (st.isActive ? 'ACTIVE' : 'INACTIVE')} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PanelCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelCard
          title="Leave Applications & Approvals"
          action={<CalendarX2 className="w-4 h-4 text-[#163a70]" />}
        >
          <form onSubmit={handleApplyLeave} className="mb-5 space-y-2.5 p-3.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                <option value="CASUAL">Casual Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="EARNED">Earned Leave</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
            </div>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for leave..."
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
            >
              Submit Leave Application
            </button>
          </form>

          {leaves.length === 0 ? (
            <EmptyState title="No Leave Requests" description="Leave applications appear here." />
          ) : (
            <div className="space-y-2.5">
              {leaves.map((lv) => (
                <div
                  key={lv.id}
                  className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold">
                      {lv.staffUser.name || lv.staffUser.email} · {lv.leaveType}
                    </p>
                    <p className="text-[11px] text-[#4b5565]">
                      {lv.startDate.slice(0, 10)} → {lv.endDate.slice(0, 10)}: {lv.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={lv.status} />
                    {isAdminOrPrincipal && lv.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReviewLeave(lv.id, 'APPROVED')}
                          className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewLeave(lv.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[10px] font-bold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </PanelCard>

        <PanelCard
          title="Substitute Teacher Management"
          action={<ArrowLeftRight className="w-4 h-4 text-[#163a70]" />}
        >
          {isAdminOrPrincipal && (
            <form onSubmit={handleAssignSubstitute} className="mb-5 space-y-2.5 p-3.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
              <select
                required
                value={subSlotId}
                onChange={(e) => setSubSlotId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                <option value="">Select Timetable Class Slot...</option>
                {slots
                  .filter((s) => s.teacher)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.batch.name} · {s.subject} ({s.startTime}) — {s.teacher?.name}
                    </option>
                  ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={subDate}
                  onChange={(e) => setSubDate(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                />
                <select
                  required
                  value={subTeacherId}
                  onChange={(e) => setSubTeacherId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="">Select Substitute Faculty...</option>
                  {staff
                    .filter((s) => s.role === 'TEACHER' || s.role === 'PRINCIPAL')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name || t.email}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
              >
                Assign Substitute
              </button>
            </form>
          )}

          {substitutions.length === 0 ? (
            <EmptyState
              title="No Active Substitutions"
              description="Assigned cover teachers appear here and on daily timetables."
            />
          ) : (
            <div className="space-y-2">
              {substitutions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 text-xs"
                >
                  <p className="font-bold">
                    {sub.date.slice(0, 10)} · {sub.timetableSlot.batch.name} ({sub.timetableSlot.subject})
                  </p>
                  <p className="text-[11px] text-[#4b5565]">
                    {sub.originalTeacher.name} → Covered by{' '}
                    <strong className="text-[#163a70]">{sub.substituteTeacher.name}</strong>
                  </p>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
