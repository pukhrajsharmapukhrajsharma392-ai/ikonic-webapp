'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Award, Printer, Plus, Save, CalendarHeart, AlertCircle } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface TestRow {
  id: string;
  title: string;
  subject: string;
  maxMarks: number;
  passingMarks: number;
  examDate: string;
  batch: {
    id: string;
    name: string;
    students?: Array<{ student: { id: string; name: string | null } }>;
  };
  marks: Array<{
    id: string;
    marksObtained: number;
    status: string;
    remarks: string | null;
    student: { id: string; name: string | null; studentProfile: { studentCode: string | null } | null };
  }>;
}

interface ReportCardRow {
  id: string;
  reportCode: string;
  termTitle: string;
  totalMarks: number;
  maxTotalMarks: number;
  percentage: number;
  grade: string;
  attendanceRate: number | null;
  teacherRemarks: string | null;
  principalRemarks: string | null;
  generatedAt: string;
  student: { id: string; name: string | null; email: string; studentProfile: { studentCode: string | null; targetProgram: string } | null };
  batch: { name: string; course: { title: string } } | null;
}

interface BatchRoster {
  id: string;
  name: string;
  students: Array<{ student: { id: string; name: string | null; email: string } }>;
}

interface PtmRow {
  id: string;
  scope: string;
  title: string;
  scheduledAt: string;
  mode: string;
  locationOrLink: string | null;
  agenda: string | null;
  insights: string | null;
  status: string;
  student: { name: string | null } | null;
  batch: { name: string } | null;
}

export default function TestsReportsPanel({
  role,
  includePtmAndWatchlist = true,
}: {
  role: UserRole;
  includePtmAndWatchlist?: boolean;
}) {
  const [tests, setTests] = useState<TestRow[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardRow[]>([]);
  const [batches, setBatches] = useState<BatchRoster[]>([]);
  const [ptms, setPtms] = useState<PtmRow[]>([]);
  const [watchlist, setWatchlist] = useState<
    Array<{ id: string; category: string; severity: string; notes: string; resolved: boolean; student: { name: string | null } }>
  >([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create test form
  const [tTitle, setTTitle] = useState('');
  const [tSubject, setTSubject] = useState('');
  const [tBatchId, setTBatchId] = useState('');
  const [tMax, setTMax] = useState(100);
  const [tPass, setTPass] = useState(35);
  const [tDate, setTDate] = useState(new Date().toISOString().slice(0, 10));

  // Marks entry
  const [selectedTestId, setSelectedTestId] = useState('');
  const [markDrafts, setMarkDrafts] = useState<Record<string, number>>({});

  // Report card generation
  const [rcStudentId, setRcStudentId] = useState('');
  const [rcBatchId, setRcBatchId] = useState('');
  const [rcTerm, setRcTerm] = useState('Mid-Term Assessment');
  const [rcRemarks, setRcRemarks] = useState('');

  // PTM Scheduling
  const [ptmTitle, setPtmTitle] = useState('');
  const [ptmScope, setPtmScope] = useState<'INDIVIDUAL' | 'CLASS'>('INDIVIDUAL');
  const [ptmStudentId, setPtmStudentId] = useState('');
  const [ptmBatchId, setPtmBatchId] = useState('');
  const [ptmDate, setPtmDate] = useState('');
  const [parentChildren, setParentChildren] = useState<Array<{ id: string; name: string | null; email: string }>>([]);

  // Watchlist entry form
  const [wlStudentId, setWlStudentId] = useState('');
  const [wlCategory, setWlCategory] = useState<'ACADEMIC' | 'ATTENDANCE' | 'FEE' | 'BEHAVIOUR'>('ACADEMIC');
  const [wlSeverity, setWlSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [wlNotes, setWlNotes] = useState('');

  // Print preview card
  const [printCard, setPrintCard] = useState<ReportCardRow | null>(null);

  const canEnterMarks = role === 'ADMIN' || role === 'PRINCIPAL' || role === 'TEACHER';

  const loadData = useCallback(async () => {
    const reqs = [fetch('/api/tests'), fetch('/api/report-cards')];
    if (canEnterMarks) reqs.push(fetch('/api/batches'));
    if (includePtmAndWatchlist) {
      reqs.push(fetch('/api/ptm'));
      reqs.push(fetch('/api/admin/watchlist'));
      if (role === 'PARENT') {
        reqs.push(fetch('/api/ims/overview'));
      }
    }

    const resList = await Promise.all(reqs);
    const tData = await resList[0].json();
    const rData = await resList[1].json();
    if (resList[0].ok) setTests(tData.tests || []);
    if (resList[1].ok) setReportCards(rData.reportCards || []);

    let idx = 2;
    if (canEnterMarks && resList[idx]) {
      const bData = await resList[idx].json();
      if (resList[idx].ok) {
        const bList = (bData.batches || []) as BatchRoster[];
        setBatches(bList);
        if (bList[0]) {
          setTBatchId((p) => p || bList[0].id);
          setRcBatchId((p) => p || bList[0].id);
        }
        const firstStudent = bList.flatMap((b) => b.students)[0]?.student;
        if (firstStudent) {
          setPtmStudentId((p) => p || firstStudent.id);
          setWlStudentId((p) => p || firstStudent.id);
        }
      }
      idx += 1;
    }

    if (includePtmAndWatchlist && resList[idx] && resList[idx + 1]) {
      const pData = await resList[idx].json();
      const wData = await resList[idx + 1].json();
      if (resList[idx].ok) setPtms(pData.ptms || []);
      if (resList[idx + 1].ok) setWatchlist(wData.entries || []);
      idx += 2;
      if (role === 'PARENT' && resList[idx] && resList[idx].ok) {
        const ovData = await resList[idx].json();
        const kids = (ovData.children || []) as Array<{ id: string; name: string | null; email: string }>;
        setParentChildren(kids);
        if (kids[0]) setPtmStudentId((p) => p || kids[0].id);
      }
    }
  }, [canEnterMarks, includePtmAndWatchlist, role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: tTitle,
        subject: tSubject,
        batchId: tBatchId,
        maxMarks: Number(tMax),
        passingMarks: Number(tPass),
        examDate: tDate,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setTTitle('');
      setTSubject('');
      setToast({ type: 'ok', text: `Test "${data.test?.title}" created.` });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to create test.' });
    }
  };

  const activeTest = tests.find((t) => t.id === selectedTestId);
  const activeTestBatch = batches.find((b) => b.id === activeTest?.batch.id);

  const handleSaveMarks = async () => {
    if (!activeTest || !activeTestBatch) return;
    const entries = activeTestBatch.students.map((s) => ({
      studentId: s.student.id,
      marksObtained: Number(markDrafts[s.student.id] ?? 0),
      status: 'PRESENT' as const,
    }));
    const res = await fetch('/api/tests', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testId: activeTest.id, entries }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Saved marks for ${data.savedCount} student(s).` });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to save marks.' });
    }
  };

  const handleGenerateReportCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/report-cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: rcStudentId,
        batchId: rcBatchId || null,
        termTitle: rcTerm,
        teacherRemarks: rcRemarks,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Report Card generated (${data.reportCard?.reportCode}).` });
      setRcRemarks('');
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to generate report card.' });
    }
  };

  const handleCreatePtm = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/ptm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: ptmTitle,
        scope: role === 'PARENT' ? 'INDIVIDUAL' : ptmScope,
        studentId: role === 'PARENT' || ptmScope === 'INDIVIDUAL' ? ptmStudentId || null : null,
        batchId: ptmBatchId || null,
        scheduledAt: ptmDate,
        mode: 'OFFLINE',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: 'PTM scheduled successfully.' });
      setPtmTitle('');
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to schedule PTM.' });
    }
  };

  const handleCompletePtm = async (id: string) => {
    const res = await fetch('/api/ptm', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        status: 'COMPLETED',
        insights: 'Reviewed attendance, test progress, and weekly study plan.',
      }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'PTM marked completed with review insights.' });
      await loadData();
    }
  };

  const handleAddWatchlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlStudentId || !wlNotes.trim()) return;
    const res = await fetch('/api/admin/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: wlStudentId,
        category: wlCategory,
        severity: wlSeverity,
        notes: wlNotes.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setWlNotes('');
      setToast({ type: 'ok', text: 'Student added to academic watchlist.' });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to flag student.' });
    }
  };

  const handleResolveWatchlist = async (id: string, resolved: boolean) => {
    const res = await fetch('/api/admin/watchlist', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, resolved }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: resolved ? 'Watchlist item resolved.' : 'Watchlist item reopened.' });
      await loadData();
    }
  };

  const allBatchStudents = batches.flatMap((b) =>
    b.students.map((s) => ({
      id: s.student.id,
      name: s.student.name || s.student.email,
      batch: b.name,
      batchId: b.id,
    }))
  );
  const uniqueStudents = Array.from(
    new Map(
      (role === 'PARENT' ? parentChildren : allBatchStudents).map((s) => [
        s.id,
        { id: s.id, name: s.name || ('email' in s ? s.email : 'Student') },
      ])
    ).values()
  );

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {printCard && (
        <PanelCard
          title="Printable Report Card Preview"
          action={
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setPrintCard(null)}
                className="px-3 py-1.5 rounded-full border border-[#dce3f0] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="p-6 rounded-2xl border-2 border-[#163a70] bg-white text-[#111318] space-y-4">
            <div className="flex items-center justify-between border-b border-[#dce3f0] pb-4">
              <div>
                <h3 className="text-xl font-bold text-[#163a70]">IKONIC EDUCATION</h3>
                <p className="text-xs text-[#4b5565]">
                  JNV Colony, Bikaner · Official Academic Report Card
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold">{printCard.reportCode}</p>
                <p>{printCard.termTitle}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-[#768294]">Student</p>
                <p className="font-bold">{printCard.student.name || printCard.student.email}</p>
              </div>
              <div>
                <p className="text-[#768294]">Student ID</p>
                <p className="font-mono font-bold">{printCard.student.studentProfile?.studentCode || '—'}</p>
              </div>
              <div>
                <p className="text-[#768294]">Batch / Course</p>
                <p className="font-bold">{printCard.batch?.name || printCard.student.studentProfile?.targetProgram || 'General'}</p>
              </div>
              <div>
                <p className="text-[#768294]">Attendance</p>
                <p className="font-bold">{printCard.attendanceRate !== null ? `${printCard.attendanceRate}%` : 'N/A'}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#f4f6fa] text-center">
              <div>
                <p className="text-[11px] text-[#768294]">Score</p>
                <p className="text-xl font-bold text-[#111318]">
                  {printCard.totalMarks} / {printCard.maxTotalMarks}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#768294]">Percentage</p>
                <p className="text-xl font-bold text-[#163a70]">{printCard.percentage}%</p>
              </div>
              <div>
                <p className="text-[11px] text-[#768294]">Grade</p>
                <p className="text-xl font-bold text-emerald-700">{printCard.grade}</p>
              </div>
            </div>
            {printCard.teacherRemarks && (
              <p className="text-xs">
                <strong>Faculty Remarks:</strong> {printCard.teacherRemarks}
              </p>
            )}
            <p className="text-[10px] text-right text-[#768294] pt-3 border-t border-[#dce3f0]">
              Generated on {new Date(printCard.generatedAt).toLocaleDateString()} · Technology Partner: YUVA TECH AI
            </p>
          </div>
        </PanelCard>
      )}

      {canEnterMarks && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PanelCard title="Create Test / Examination">
            <form onSubmit={handleCreateTest} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="Test Title (e.g. Accounts Unit Test 1)"
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                required
                value={tSubject}
                onChange={(e) => setTSubject(e.target.value)}
                placeholder="Subject"
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <select
                required
                value={tBatchId}
                onChange={(e) => setTBatchId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={tDate}
                onChange={(e) => setTDate(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                required
                value={tMax}
                onChange={(e) => setTMax(Number(e.target.value))}
                placeholder="Max Marks"
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="number"
                required
                value={tPass}
                onChange={(e) => setTPass(Number(e.target.value))}
                placeholder="Passing Marks"
                className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Create Test
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#dce3f0] dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold">Enter Marks for Test</p>
              <select
                value={selectedTestId}
                onChange={(e) => setSelectedTestId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                <option value="">Select Test to Enter Marks...</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.batch.name}) · Max {t.maxMarks}
                  </option>
                ))}
              </select>

              {activeTest && activeTestBatch && (
                <div className="space-y-2">
                  {activeTestBatch.students.map((s) => (
                    <div key={s.student.id} className="flex items-center justify-between text-xs">
                      <span>{s.student.name || s.student.email}</span>
                      <input
                        type="number"
                        min={0}
                        max={activeTest.maxMarks}
                        value={
                          markDrafts[s.student.id] ??
                          activeTest.marks.find((m) => m.student.id === s.student.id)?.marksObtained ??
                          0
                        }
                        onChange={(e) =>
                          setMarkDrafts((p) => ({
                            ...p,
                            [s.student.id]: Number(e.target.value),
                          }))
                        }
                        className="w-24 px-2.5 py-1 rounded-lg border border-[#dce3f0] bg-white dark:bg-slate-900"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleSaveMarks()}
                    className="w-full py-2 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Marks
                  </button>
                </div>
              )}
            </div>
          </PanelCard>

          <PanelCard title="Generate Student Report Card">
            <form onSubmit={handleGenerateReportCard} className="space-y-3">
              <select
                required
                value={rcStudentId}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  setRcStudentId(chosenId);
                  const matched = allBatchStudents.find((s) => s.id === chosenId);
                  if (matched?.batchId) setRcBatchId(matched.batchId);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                <option value="">Select Student...</option>
                {allBatchStudents.map((s, idx) => (
                  <option key={`${s.id}-${idx}`} value={s.id}>
                    {s.name} ({s.batch})
                  </option>
                ))}
              </select>
              <input
                required
                value={rcTerm}
                onChange={(e) => setRcTerm(e.target.value)}
                placeholder="Term Title (e.g. Quarterly Report)"
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <textarea
                rows={2}
                value={rcRemarks}
                onChange={(e) => setRcRemarks(e.target.value)}
                placeholder="Faculty Remarks..."
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
              >
                Compute & Generate Report Card
              </button>
            </form>
          </PanelCard>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelCard title="Test Results" action={<Award className="w-4 h-4 text-[#163a70]" />}>
          {tests.length === 0 ? (
            <EmptyState title="No Test Results Recorded" description="Test scores and grades appear here." />
          ) : (
            <div className="space-y-3">
              {tests.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl border border-[#dce3f0] dark:border-slate-800 text-xs space-y-2">
                  <div className="flex justify-between font-bold">
                    <span>
                      {t.title} ({t.subject})
                    </span>
                    <span className="font-mono">Max: {t.maxMarks}</span>
                  </div>
                  {t.marks.map((m) => (
                    <div key={m.id} className="flex justify-between text-[11px]">
                      <span>{m.student.name || 'Student'}</span>
                      <span className="font-bold text-[#163a70] dark:text-blue-400">
                        {m.marksObtained} / {t.maxMarks}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </PanelCard>

        <PanelCard title="Published Report Cards">
          {reportCards.length === 0 ? (
            <EmptyState title="No Report Cards Published" description="Generated report cards with grades & attendance appear here." />
          ) : (
            <div className="space-y-2.5">
              {reportCards.map((rc) => (
                <div
                  key={rc.id}
                  className="p-3.5 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold">
                      {rc.student.name || rc.student.email} · {rc.termTitle}
                    </p>
                    <p className="text-[11px] text-[#4b5565]">
                      {rc.percentage}% · Grade <strong>{rc.grade}</strong> · Code: {rc.reportCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintCard(rc)}
                    className="px-3 py-1.5 rounded-full bg-[#eaf0fa] text-[#163a70] font-bold inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> Printable Card
                  </button>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
      </div>

      {includePtmAndWatchlist && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PanelCard
            title="Parent-Teacher Meetings (PTM)"
            action={<CalendarHeart className="w-4 h-4 text-[#163a70]" />}
          >
            <form onSubmit={handleCreatePtm} className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
              <input
                required
                value={ptmTitle}
                onChange={(e) => setPtmTitle(e.target.value)}
                placeholder="PTM Topic / Title"
                className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="datetime-local"
                required
                value={ptmDate}
                onChange={(e) => setPtmDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              {canEnterMarks && (
                <>
                  <select
                    value={ptmScope}
                    onChange={(e) => setPtmScope(e.target.value as 'INDIVIDUAL' | 'CLASS')}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                  >
                    <option value="INDIVIDUAL">Individual PTM</option>
                    <option value="CLASS">Class-Wise PTM</option>
                  </select>
                  {ptmScope === 'CLASS' ? (
                    <select
                      value={ptmBatchId}
                      onChange={(e) => setPtmBatchId(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                    >
                      <option value="">Batch (for Class PTM)</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      required
                      value={ptmStudentId}
                      onChange={(e) => setPtmStudentId(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                    >
                      <option value="">Select Student...</option>
                      {uniqueStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}
              {role === 'PARENT' && (
                <select
                  required
                  value={ptmStudentId}
                  onChange={(e) => setPtmStudentId(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="">Select Child...</option>
                  {uniqueStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="sm:col-span-2 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold"
              >
                Schedule PTM
              </button>
            </form>

            {ptms.length === 0 ? (
              <EmptyState title="No PTMs Scheduled" description="Individual and class-wise PTMs appear here." />
            ) : (
              <div className="space-y-2">
                {ptms.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold">
                        {p.title} ({p.scope})
                      </p>
                      <p className="text-[11px] text-[#768294]">
                        {new Date(p.scheduledAt).toLocaleString()} · {p.mode}
                        {p.student?.name ? ` · ${p.student.name}` : ''}
                      </p>
                      {p.insights && (
                        <p className="text-[11px] text-[#163a70] dark:text-blue-400 mt-1">
                          Insights: {p.insights}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={p.status} />
                      {canEnterMarks && p.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() => void handleCompletePtm(p.id)}
                          className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </PanelCard>

          <PanelCard
            title="Student Academic Watchlist"
            action={<AlertCircle className="w-4 h-4 text-[#163a70]" />}
          >
            {canEnterMarks && (
              <form onSubmit={handleAddWatchlist} className="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
                <select
                  required
                  value={wlStudentId}
                  onChange={(e) => setWlStudentId(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="">Select Student...</option>
                  {uniqueStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={wlCategory}
                  onChange={(e) => setWlCategory(e.target.value as 'ACADEMIC' | 'ATTENDANCE' | 'FEE' | 'BEHAVIOUR')}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="ACADEMIC">Academic</option>
                  <option value="ATTENDANCE">Attendance</option>
                  <option value="FEE">Fee</option>
                  <option value="BEHAVIOUR">Behaviour</option>
                </select>
                <select
                  value={wlSeverity}
                  onChange={(e) => setWlSeverity(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
                <input
                  required
                  value={wlNotes}
                  onChange={(e) => setWlNotes(e.target.value)}
                  placeholder="Observation & action plan..."
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                />
                <button
                  type="submit"
                  className="py-2 rounded-full bg-[#163a70] text-white text-xs font-bold"
                >
                  Flag Student
                </button>
              </form>
            )}
            {watchlist.length === 0 ? (
              <EmptyState title="Watchlist Clear" description="No students currently flagged for extra support." />
            ) : (
              <div className="space-y-2">
                {watchlist.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {w.student.name || 'Student'} · {w.category}
                      </p>
                      <p className="text-[11px] text-[#4b5565]">{w.notes}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={w.resolved ? 'RESOLVED' : w.severity} />
                      {canEnterMarks && !w.resolved && (
                        <button
                          type="button"
                          onClick={() => void handleResolveWatchlist(w.id, true)}
                          className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </PanelCard>
        </div>
      )}
    </div>
  );
}
