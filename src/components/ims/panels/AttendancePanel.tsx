'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckSquare, CalendarDays, Save } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface BatchRosterItem {
  id: string;
  name: string;
  code: string;
  students: Array<{
    student: {
      id: string;
      name: string | null;
      email: string;
      studentProfile: { studentCode: string | null } | null;
    };
  }>;
}

interface AttendanceRow {
  id: string;
  attendanceCode: string;
  date: string;
  status: string;
  remarks: string | null;
  batch: { id: string; name: string };
  student: { id: string; name: string | null; email: string; studentProfile: { studentCode: string | null } | null };
  markedBy: { name: string | null } | null;
}

export default function AttendancePanel({ role }: { role: UserRole }) {
  const [batches, setBatches] = useState<BatchRosterItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [markDate, setMarkDate] = useState(new Date().toISOString().slice(0, 10));
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, absent: 0, late: 0, excused: 0 });
  const [draftStatus, setDraftStatus] = useState<
    Record<string, { status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; remarks: string }>
  >({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canMark = role === 'ADMIN' || role === 'TEACHER';

  const loadData = useCallback(async () => {
    const query = new URLSearchParams();
    if (monthFilter) query.set('month', monthFilter);
    if (selectedBatchId && canMark) query.set('batchId', selectedBatchId);

    const reqs = [fetch(`/api/attendance?${query.toString()}`)];
    if (canMark || role === 'PRINCIPAL') reqs.push(fetch('/api/batches'));

    const [attRes, batRes] = await Promise.all(reqs);
    const attData = await attRes.json();
    if (attRes.ok) {
      setRecords(attData.records || []);
      setSummary(attData.summary || { total: 0, present: 0, absent: 0, late: 0, excused: 0 });
    }
    if (batRes && batRes.ok) {
      const batData = await batRes.json();
      const list = (batData.batches || []) as BatchRosterItem[];
      setBatches(list);
      if (!selectedBatchId && list[0]) {
        setSelectedBatchId(list[0].id);
      }
    }
  }, [monthFilter, selectedBatchId, canMark, role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeBatch = batches.find((b) => b.id === selectedBatchId);

  useEffect(() => {
    if (!activeBatch) return;
    const next: Record<string, { status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; remarks: string }> = {};
    for (const s of activeBatch.students) {
      const existingForDay = records.find(
        (r) =>
          r.student.id === s.student.id &&
          r.batch.id === activeBatch.id &&
          r.date.slice(0, 10) === markDate
      );
      next[s.student.id] = {
        status:
          (existingForDay?.status as 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED') || 'PRESENT',
        remarks: existingForDay?.remarks || '',
      };
    }
    setDraftStatus(next);
  }, [activeBatch, markDate, records]);

  const handleSaveAttendance = async () => {
    if (!activeBatch || activeBatch.students.length === 0) return;
    setSaving(true);
    setToast(null);
    try {
      const entries = activeBatch.students.map((s) => ({
        studentId: s.student.id,
        status: draftStatus[s.student.id]?.status || 'PRESENT',
        remarks: draftStatus[s.student.id]?.remarks || undefined,
      }));
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: activeBatch.id,
          date: markDate,
          entries,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: 'ok',
          text: `Attendance saved for ${data.savedCount} student(s) on ${markDate}. Absentee alerts & Google Sheets sync triggered.`,
        });
        await loadData();
      } else {
        setToast({ type: 'err', text: data.error || 'Failed to save attendance.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const rate =
    summary.total > 0
      ? Math.round(((summary.present + summary.late) / summary.total) * 100)
      : 100;

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard tone="navy" label="Attendance Rate" value={`${rate}%`} icon={<CheckSquare className="w-5 h-5" />} />
        <StatCard tone="success" label="Present" value={summary.present} />
        <StatCard tone="warning" label="Absent" value={summary.absent} />
        <StatCard label="Late / Excused" value={summary.late + summary.excused} />
      </div>

      {canMark && (
        <PanelCard
          title="Mark Daily Batch Attendance"
          subtitle="Absent students and linked parents receive automatic alerts"
        >
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs font-semibold"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.students.length} students)
                </option>
              ))}
            </select>
            <input
              type="date"
              value={markDate}
              onChange={(e) => setMarkDate(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <button
              type="button"
              disabled={saving || !activeBatch || activeBatch.students.length === 0}
              onClick={() => void handleSaveAttendance()}
              className="ml-auto px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
            </button>
          </div>

          {!activeBatch || activeBatch.students.length === 0 ? (
            <EmptyState
              title="No Students Assigned to Batch"
              description="Assign students to this batch in Students or Batches management to mark daily attendance."
            />
          ) : (
            <div className="divide-y divide-[#dce3f0] dark:divide-slate-800">
              {activeBatch.students.map(({ student }) => {
                const current = draftStatus[student.id]?.status || 'PRESENT';
                return (
                  <div
                    key={student.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111318] dark:text-white">
                        {student.name || student.email}
                      </p>
                      <p className="text-[11px] text-[#768294]">
                        {student.studentProfile?.studentCode || student.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            setDraftStatus((prev) => ({
                              ...prev,
                              [student.id]: {
                                status: st,
                                remarks: prev[student.id]?.remarks || '',
                              },
                            }))
                          }
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                            current === st
                              ? st === 'PRESENT'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : st === 'ABSENT'
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-[#163a70] text-white border-[#163a70]'
                              : 'bg-white dark:bg-slate-900 border-[#dce3f0] dark:border-slate-700 text-[#4b5565]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </PanelCard>
      )}

      <PanelCard
        title="Monthly Attendance History & Reports"
        action={
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#163a70]" />
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
          </div>
        }
      >
        {records.length === 0 ? (
          <EmptyState
            title="No Attendance Records for Selected Month"
            description="Daily marked attendance records will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="py-2.5 pr-3">Batch</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-mono">{r.date.slice(0, 10)}</td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {r.student.name || r.student.email}
                    </td>
                    <td className="py-2.5 pr-3">{r.batch.name}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2.5 text-[#768294]">{r.markedBy?.name || 'System'}</td>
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
