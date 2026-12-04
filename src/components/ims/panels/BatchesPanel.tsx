'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Plus, Upload, FileText, CheckCircle2, Download, Trash2 } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface BatchRow {
  id: string;
  code: string;
  name: string;
  mode: string;
  classroom: string | null;
  scheduleSummary: string | null;
  status: string;
  course: { id: string; title: string };
  primaryTeacher: { id: string; name: string | null } | null;
  students: Array<{ student: { id: string; name: string | null; email: string } }>;
  _count: { students: number; attendance: number; tests: number };
}

interface SyllabusRow {
  id: string;
  unitTitle: string;
  topicTitle: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  course: { id: string; title: string };
  batch: { id: string; name: string } | null;
}

interface NoteRow {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  createdAt: string;
  course: { title: string };
  batch: { name: string } | null;
}

export default function BatchesPanel({ role }: { role: UserRole }) {
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; name: string | null; email: string }>>([]);
  const [syllabus, setSyllabus] = useState<SyllabusRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Batch creation
  const [bName, setBName] = useState('');
  const [bCourseId, setBCourseId] = useState('');
  const [bTeacherId, setBTeacherId] = useState('');
  const [bMode, setBMode] = useState<'OFFLINE' | 'ONLINE' | 'HYBRID'>('OFFLINE');
  const [bRoom, setBRoom] = useState('');
  const [bSchedule, setBSchedule] = useState('');

  // Syllabus add
  const [syCourseId, setSyCourseId] = useState('');
  const [syBatchId, setSyBatchId] = useState('');
  const [syUnit, setSyUnit] = useState('');
  const [syTopic, setSyTopic] = useState('');

  // Note upload
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCourseId, setNoteCourseId] = useState('');
  const [noteBatchId, setNoteBatchId] = useState('');
  const [noteFile, setNoteFile] = useState<File | null>(null);
  const [uploadingNote, setUploadingNote] = useState(false);

  const canManageBatches = role === 'ADMIN' || role === 'PRINCIPAL';
  const canManageAcademics = role === 'ADMIN' || role === 'PRINCIPAL' || role === 'TEACHER';

  const loadAll = useCallback(async () => {
    const reqs = [
      fetch('/api/batches'),
      fetch('/api/courses'),
      fetch('/api/syllabus'),
      fetch('/api/notes'),
    ];
    if (canManageBatches) reqs.push(fetch('/api/admin/staff'));

    const [bRes, cRes, syRes, nRes, stRes] = await Promise.all(reqs);
    const [bData, cData, syData, nData] = await Promise.all([
      bRes.json(),
      cRes.json(),
      syRes.json(),
      nRes.json(),
    ]);
    if (bRes.ok) setBatches(bData.batches || []);
    if (cRes.ok) {
      const list = cData.courses || [];
      setCourses(list);
      if (list[0]) {
        setBCourseId((prev) => prev || list[0].id);
        setSyCourseId((prev) => prev || list[0].id);
        setNoteCourseId((prev) => prev || list[0].id);
      }
    }
    if (syRes.ok) setSyllabus(syData.topics || []);
    if (nRes.ok) setNotes(nData.notes || []);
    if (stRes && stRes.ok) {
      const stData = await stRes.json();
      setTeachers((stData.staff || []).filter((s: { role: string }) => s.role === 'TEACHER' || s.role === 'PRINCIPAL' || s.role === 'ADMIN'));
    }
  }, [canManageBatches]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: bName,
        courseId: bCourseId,
        primaryTeacherId: bTeacherId || null,
        mode: bMode,
        classroom: bRoom,
        scheduleSummary: bSchedule,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({ type: 'ok', text: `Batch "${data.batch?.name}" created.` });
      setBName('');
      setBRoom('');
      setBSchedule('');
      await loadAll();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to create batch.' });
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/syllabus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseId: syCourseId,
        batchId: syBatchId || null,
        unitTitle: syUnit,
        topicTitle: syTopic,
      }),
    });
    if (res.ok) {
      setSyUnit('');
      setSyTopic('');
      setToast({ type: 'ok', text: 'Syllabus topic added.' });
      await loadAll();
    }
  };

  const handleToggleSyllabus = async (
    id: string,
    status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
  ) => {
    const res = await fetch('/api/syllabus', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      await loadAll();
    }
  };

  const handleUploadNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteFile || !noteCourseId) return;
    setUploadingNote(true);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append('title', noteTitle);
      fd.append('courseId', noteCourseId);
      if (noteBatchId) fd.append('batchId', noteBatchId);
      fd.append('file', noteFile);

      const res = await fetch('/api/notes', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok) {
        setToast({ type: 'ok', text: `Uploaded "${data.note?.fileName}" securely to Private Storage.` });
        setNoteTitle('');
        setNoteFile(null);
        await loadAll();
      } else {
        setToast({ type: 'err', text: data.error || 'Failed to upload class note.' });
      }
    } finally {
      setUploadingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    const res = await fetch(`/api/notes?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Class note deleted.' });
      await loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {canManageBatches && (
        <PanelCard title="Create New Coaching Batch">
          <form onSubmit={handleCreateBatch} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={bName}
              onChange={(e) => setBName(e.target.value)}
              placeholder="Batch Name (e.g. 12th Commerce Morning)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              required
              value={bCourseId}
              onChange={(e) => setBCourseId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={bTeacherId}
              onChange={(e) => setBTeacherId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="">Primary Teacher (Optional)</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.email}
                </option>
              ))}
            </select>
            <select
              value={bMode}
              onChange={(e) => setBMode(e.target.value as 'OFFLINE' | 'ONLINE' | 'HYBRID')}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="OFFLINE">Offline</option>
              <option value="ONLINE">Online</option>
              <option value="HYBRID">Hybrid</option>
            </select>
            <input
              value={bRoom}
              onChange={(e) => setBRoom(e.target.value)}
              placeholder="Classroom (e.g. Hall 101)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              value={bSchedule}
              onChange={(e) => setBSchedule(e.target.value)}
              placeholder="Schedule Summary (Mon-Sat 4:00 PM)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Batch
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      <PanelCard
        title={`Active & Scheduled Batches (${batches.length})`}
        action={<Layers className="w-4 h-4 text-[#163a70]" />}
      >
        {batches.length === 0 ? (
          <EmptyState title="No Batches Yet" description="Create your first coaching batch above." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {batches.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#111318] dark:text-white">{b.name}</p>
                    <p className="text-[11px] font-mono text-[#768294]">{b.code}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <p className="text-xs text-[#163a70] dark:text-blue-400 font-semibold">
                  {b.course.title}
                </p>
                <p className="text-[11px] text-[#4b5565] dark:text-slate-400">
                  Teacher: {b.primaryTeacher?.name || 'Unassigned'} · {b.mode}
                  {b.classroom ? ` · ${b.classroom}` : ''}
                </p>
                {b.scheduleSummary && (
                  <p className="text-[11px] text-[#4b5565] dark:text-slate-400">
                    Schedule: {b.scheduleSummary}
                  </p>
                )}
                <p className="text-[11px] font-bold pt-1">
                  {b._count.students} Students · {b._count.tests} Tests
                </p>
              </div>
            ))}
          </div>
        )}
      </PanelCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelCard
          title="Course & Batch Syllabus Tracking"
          action={<CheckCircle2 className="w-4 h-4 text-[#163a70]" />}
        >
          {canManageAcademics && (
            <form onSubmit={handleAddTopic} className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
              <select
                value={syCourseId}
                onChange={(e) => setSyCourseId(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                value={syBatchId}
                onChange={(e) => setSyBatchId(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              >
                <option value="">All Batches for Course</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input
                required
                value={syUnit}
                onChange={(e) => setSyUnit(e.target.value)}
                placeholder="Unit / Chapter"
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                required
                value={syTopic}
                onChange={(e) => setSyTopic(e.target.value)}
                placeholder="Topic Title"
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold"
              >
                Add Syllabus Topic
              </button>
            </form>
          )}

          {syllabus.length === 0 ? (
            <EmptyState title="No Syllabus Topics Added" description="Track completed vs pending topics here." />
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {syllabus.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold">
                      {t.unitTitle}: {t.topicTitle}
                    </p>
                    <p className="text-[11px] text-[#768294]">
                      {t.course.title} {t.batch ? `· ${t.batch.name}` : ''}
                    </p>
                  </div>
                  {canManageAcademics ? (
                    <select
                      value={t.status}
                      onChange={(e) =>
                        void handleToggleSyllabus(
                          t.id,
                          e.target.value as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
                        )
                      }
                      className="px-2.5 py-1 rounded-full bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-[11px] font-bold"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                  ) : (
                    <StatusBadge status={t.status} />
                  )}
                </div>
              ))}
            </div>
          )}
        </PanelCard>

        <PanelCard
          title="Class Notes & PDF Materials (Private Storage)"
          action={<FileText className="w-4 h-4 text-[#163a70]" />}
        >
          {canManageAcademics && (
            <form onSubmit={handleUploadNote} className="mb-4 space-y-2.5 p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note Title (e.g. Ch 1 Accounts Notes)"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                />
                <select
                  value={noteCourseId}
                  onChange={(e) => setNoteCourseId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={noteBatchId}
                  onChange={(e) => setNoteBatchId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                >
                  <option value="">All Students in Course</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={(e) => setNoteFile(e.target.files?.[0] ?? null)}
                  className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:bg-[#163a70] file:text-white file:font-semibold"
                />
              </div>
              <button
                type="submit"
                disabled={uploadingNote}
                className="w-full py-2 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingNote ? 'Validating & Uploading...' : 'Upload Class Note (Max 10 MB)'}
              </button>
            </form>
          )}

          {notes.length === 0 ? (
            <EmptyState title="No Class Notes Uploaded" description="Upload PDF/document study material above." />
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl border border-[#dce3f0] dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{n.title}</p>
                    <p className="text-[11px] text-[#768294] truncate">
                      {n.course.title} {n.batch ? `· ${n.batch.name}` : ''} ·{' '}
                      {Math.max(1, Math.round(n.fileSizeBytes / 1024))} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/api/files/notes/${n.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-full bg-[#eaf0fa] text-[#163a70] font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Open
                    </a>
                    {canManageAcademics && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(n.id)}
                        className="p-1.5 rounded-full text-red-600 hover:bg-red-50"
                        title="Delete note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </PanelCard>
      </div>
    </div>
  );
}
