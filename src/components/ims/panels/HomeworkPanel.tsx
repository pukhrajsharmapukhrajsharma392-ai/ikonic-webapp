'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Download, Upload, FileText } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface HomeworkRow {
  id: string;
  title: string;
  instructions: string;
  dueDate: string;
  attachmentName: string | null;
  batch: { id: string; name: string };
  teacher: { name: string | null } | null;
  submissions: Array<{
    id: string;
    submissionText: string | null;
    fileName: string | null;
    status: string;
    teacherFeedback: string | null;
    submittedAt: string;
    student: { id: string; name: string | null; studentProfile: { studentCode: string | null } | null };
  }>;
}

interface NoteRow {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  course: { title: string };
  batch: { name: string } | null;
}

export default function HomeworkPanel({ role }: { role: UserRole }) {
  const [homeworks, setHomeworks] = useState<HomeworkRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [batches, setBatches] = useState<Array<{ id: string; name: string }>>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create Homework
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [batchId, setBatchId] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 86400_000 * 3).toISOString().slice(0, 10));
  const [hwFile, setHwFile] = useState<File | null>(null);

  // Student submit
  const [subText, setSubText] = useState<Record<string, string>>({});
  const [subFiles, setSubFiles] = useState<Record<string, File | null>>({});

  // Teacher feedback
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  const canCreate = role === 'ADMIN' || role === 'PRINCIPAL' || role === 'TEACHER';

  const loadData = useCallback(async () => {
    const reqs = [fetch('/api/homework'), fetch('/api/notes')];
    if (canCreate) reqs.push(fetch('/api/batches'));

    const [hRes, nRes, bRes] = await Promise.all(reqs);
    const [hData, nData] = await Promise.all([hRes.json(), nRes.json()]);
    if (hRes.ok) setHomeworks(hData.homeworks || []);
    if (nRes.ok) setNotes(nData.notes || []);
    if (bRes && bRes.ok) {
      const bData = await bRes.json();
      setBatches(bData.batches || []);
      if (bData.batches?.[0]) setBatchId((p) => p || bData.batches[0].id);
    }
  }, [canCreate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('title', title);
    fd.append('instructions', instructions);
    fd.append('batchId', batchId);
    fd.append('dueDate', dueDate);
    if (hwFile) fd.append('file', hwFile);

    const res = await fetch('/api/homework', { method: 'POST', body: fd });
    const data = await res.json();
    if (res.ok) {
      setTitle('');
      setInstructions('');
      setHwFile(null);
      setToast({ type: 'ok', text: 'Homework assigned to batch students.' });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to assign homework.' });
    }
  };

  const handleStudentSubmit = async (hwId: string) => {
    const fd = new FormData();
    fd.append('homeworkId', hwId);
    if (subText[hwId]) fd.append('submissionText', subText[hwId]);
    if (subFiles[hwId]) fd.append('file', subFiles[hwId]!);

    const res = await fetch('/api/homework', { method: 'PUT', body: fd });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: 'Homework submitted securely.' });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to submit homework.' });
    }
  };

  const handleReview = async (
    submissionId: string,
    status: 'REVIEWED' | 'RESUBMIT_REQUIRED'
  ) => {
    const res = await fetch('/api/homework', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submissionId,
        status,
        teacherFeedback: feedbackDraft[submissionId] || undefined,
      }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Submission review saved.' });
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {canCreate && (
        <PanelCard title="Create & Assign Homework">
          <form onSubmit={handleCreateHomework} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Assignment Title"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              required
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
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
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <textarea
              required
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Detailed homework instructions..."
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <div className="flex flex-col justify-between gap-2">
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setHwFile(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
              <button
                type="submit"
                className="py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Assign Homework
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      <PanelCard
        title="Homework & Submissions"
        action={<ClipboardList className="w-4 h-4 text-[#163a70]" />}
      >
        {homeworks.length === 0 ? (
          <EmptyState
            title="No Homework Assigned Yet"
            description="Batch assignments and student submissions appear here."
          />
        ) : (
          <div className="space-y-4">
            {homeworks.map((hw) => (
              <div
                key={hw.id}
                className="rounded-2xl border border-[#dce3f0] dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">{hw.title}</p>
                    <p className="text-xs text-[#4b5565] dark:text-slate-400">
                      Batch: {hw.batch.name} · Due: {hw.dueDate.slice(0, 10)}
                    </p>
                    <p className="text-xs mt-1">{hw.instructions}</p>
                  </div>
                  {hw.attachmentName && (
                    <a
                      href={`/api/files/homework/assignment/${hw.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-full bg-[#eaf0fa] text-[#163a70] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {hw.attachmentName}
                    </a>
                  )}
                </div>

                {role === 'STUDENT' && (
                  <div className="p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70 space-y-2">
                    <textarea
                      rows={2}
                      value={subText[hw.id] ?? hw.submissions[0]?.submissionText ?? ''}
                      onChange={(e) => setSubText((p) => ({ ...p, [hw.id]: e.target.value }))}
                      placeholder="Write your notes or answer..."
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setSubFiles((p) => ({ ...p, [hw.id]: e.target.files?.[0] ?? null }))
                        }
                        className="text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleStudentSubmit(hw.id)}
                        className="px-4 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
                      >
                        {hw.submissions[0] ? 'Resubmit Homework' : 'Submit Homework'}
                      </button>
                    </div>
                  </div>
                )}

                {hw.submissions.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#dce3f0] dark:border-slate-800">
                    {hw.submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/50 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-bold">
                            {sub.student.name || 'Student'} ({sub.student.studentProfile?.studentCode || '—'})
                          </p>
                          {sub.submissionText && <p className="text-[#4b5565]">{sub.submissionText}</p>}
                          {sub.teacherFeedback && (
                            <p className="text-[#163a70] font-semibold mt-1">
                              Teacher Feedback: {sub.teacherFeedback}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={sub.status} />
                          {sub.fileName && (
                            <a
                              href={`/api/files/homework/submission/${sub.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-full bg-white border border-[#dce3f0] font-semibold"
                            >
                              View File
                            </a>
                          )}
                          {canCreate && (
                            <div className="flex items-center gap-1">
                              <input
                                value={feedbackDraft[sub.id] ?? ''}
                                onChange={(e) =>
                                  setFeedbackDraft((p) => ({ ...p, [sub.id]: e.target.value }))
                                }
                                placeholder="Remarks..."
                                className="px-2 py-1 rounded-lg border border-[#dce3f0] bg-white dark:bg-slate-900 text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleReview(sub.id, 'REVIEWED')}
                                className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                              >
                                Approve
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </PanelCard>

      <PanelCard
        title="Batch Class Notes & Study Material"
        action={<FileText className="w-4 h-4 text-[#163a70]" />}
      >
        {notes.length === 0 ? (
          <EmptyState title="No Class Notes Shared Yet" description="Teachers upload PDFs and notes per course/batch." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notes.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold">{n.title}</p>
                  <p className="text-[11px] text-[#768294]">
                    {n.course.title} {n.batch ? `· ${n.batch.name}` : ''}
                  </p>
                </div>
                <a
                  href={`/api/files/notes/${n.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-full bg-[#eaf0fa] text-[#163a70] font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Download
                </a>
              </div>
            ))}
          </div>
        )}
      </PanelCard>
    </div>
  );
}
