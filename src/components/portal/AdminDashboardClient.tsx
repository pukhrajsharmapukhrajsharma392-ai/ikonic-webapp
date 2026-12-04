'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import {
  ShieldCheck,
  Video,
  Users,
  Plus,
  Save,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Eye,
  LayoutDashboard,
} from 'lucide-react';
import SecureVideoPlayer from './SecureVideoPlayer';

interface VideoLinkRecord {
  id: string;
  youtubeVideoId: string | null;
  unlistedUrl: string;
  visibility: string;
  updatedAt: string;
}

interface AdminLesson {
  id: string;
  title: string;
  summary: string | null;
  durationLabel: string;
  isPublished: boolean;
  videoLink: VideoLinkRecord | null;
}

interface AdminModule {
  id: string;
  title: string;
  description: string | null;
  lessons: AdminLesson[];
}

interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  category: string;
  modules: AdminModule[];
  _count: { enrollments: number };
}

interface StudentEnrollmentRow {
  id: string;
  courseId: string;
  courseTitle: string;
  status: string;
}

interface StudentPiiDetails {
  phone: string | null;
  maskedPhone: string | null;
  address: string | null;
  guardianName: string | null;
}

interface StudentRow {
  id: string;
  name: string | null;
  email: string;
  isActive?: boolean;
  registrationCompleted: boolean;
  targetProgram: string | null;
  preferredMode: string | null;
  hasProfile: boolean;
  enrolledCourses: string[];
  enrollmentRecords?: StudentEnrollmentRow[];
}

interface PaginationMeta {
  limit: number;
  offset: number;
  total: number;
  hasMore: boolean;
}

export default function AdminDashboardClient({
  adminName,
  adminEmail,
}: {
  adminName: string;
  adminEmail: string;
}) {
  const [tab, setTab] = useState<'videos' | 'students'>('videos');
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});
  const [savingLessonId, setSavingLessonId] = useState<string | null>(null);
  const [previewLesson, setPreviewLesson] = useState<{ title: string; videoId: string } | null>(
    null
  );
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add module / lesson forms
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [targetModuleId, setTargetModuleId] = useState('');
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonUrl, setNewLessonUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState<string | null>(null);
  const [studentOffset, setStudentOffset] = useState(0);
  const studentLimit = 20;
  const [pagination, setPagination] = useState<PaginationMeta>({
    limit: 20,
    offset: 0,
    total: 0,
    hasMore: false,
  });
  const [revealedPii, setRevealedPii] = useState<Record<string, StudentPiiDetails | null>>({});
  const [loadingPiiId, setLoadingPiiId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/courses?limit=${studentLimit}&offset=${studentOffset}`
      );
      const data = await res.json();
      if (res.ok) {
        setCourses(data.courses || []);
        setStudents(data.students || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        if (!selectedCourseId && data.courses?.length > 0) {
          setSelectedCourseId(data.courses[0].id);
        }
        const drafts: Record<string, string> = {};
        for (const c of data.courses || []) {
          for (const m of c.modules || []) {
            for (const l of m.lessons || []) {
              drafts[l.id] = l.videoLink?.unlistedUrl || '';
            }
          }
        }
        setUrlDrafts(drafts);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, studentOffset]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];

  const handleSaveVideoLink = async (lesson: AdminLesson) => {
    const youtubeUrl = urlDrafts[lesson.id] ?? '';
    setSavingLessonId(lesson.id);
    setToast(null);

    try {
      const res = await fetch('/api/admin/video-links', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId: lesson.id,
          youtubeUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'Could not update video link.' });
      } else {
        setToast({
          type: 'ok',
          text: `Saved & encrypted unlisted video ID (${data.videoLink.youtubeVideoId}) for "${lesson.title}".`,
        });
        await loadData();
      }
    } finally {
      setSavingLessonId(null);
    }
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !newModuleTitle.trim()) return;
    setCreating(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'module',
          courseId: activeCourse.id,
          title: newModuleTitle,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewModuleTitle('');
        setToast({ type: 'ok', text: `Created module "${data.module.title}".` });
        await loadData();
      } else {
        setToast({ type: 'err', text: data.error || 'Failed to add module.' });
      }
    } finally {
      setCreating(false);
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const modId = targetModuleId || activeCourse?.modules[0]?.id;
    if (!modId || !newLessonTitle.trim()) return;
    setCreating(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'lesson',
          moduleId: modId,
          title: newLessonTitle,
          youtubeUrl: newLessonUrl,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewLessonTitle('');
        setNewLessonUrl('');
        setToast({ type: 'ok', text: `Added lesson "${data.lesson.title}".` });
        await loadData();
      } else {
        setToast({ type: 'err', text: data.error || 'Failed to add lesson.' });
      }
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateEnrollmentStatus = async (
    enrollmentId: string,
    status: 'ACTIVE' | 'SUSPENDED'
  ) => {
    setUpdatingEnrollmentId(enrollmentId);
    setToast(null);
    try {
      const res = await fetch('/api/admin/enrollments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enrollmentId, status }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({ type: 'ok', text: data.message || `Updated enrollment to ${status}.` });
        await loadData();
      } else {
        setToast({ type: 'err', text: data.error || 'Could not update enrollment status.' });
      }
    } finally {
      setUpdatingEnrollmentId(null);
    }
  };

  const handleToggleStudentPii = async (studentId: string) => {
    if (revealedPii[studentId]) {
      setRevealedPii((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      return;
    }

    setLoadingPiiId(studentId);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/students/${encodeURIComponent(studentId)}/pii`);
      const data = await res.json();
      if (res.ok && data.pii) {
        setRevealedPii((prev) => ({
          ...prev,
          [studentId]: data.pii,
        }));
      } else {
        setToast({
          type: 'err',
          text: data.error || 'Unable to decrypt student PII record.',
        });
      }
    } finally {
      setLoadingPiiId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#eeeef0] text-[#171717] pb-16">
      <header className="bg-white border-b border-[#e8e8eb] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/images/ikonic-logo.jpg"
              alt="Ikonic Education"
              className="h-9 w-auto object-contain mix-blend-multiply"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">Ikonic Admin Studio</span>
                <span className="px-2 py-0.5 rounded-full bg-[#163a70] text-white text-[10px] font-bold uppercase">
                  RBAC Admin
                </span>
              </div>
              <p className="text-[11px] text-[#5f5f66]">
                {adminName} ({adminEmail})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-full bg-[#f4f4f5] hover:bg-[#e8e8eb] text-xs font-semibold flex items-center gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Student View</span>
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="px-4 py-2 rounded-full bg-[#171717] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-8 space-y-6">
        {/* Top Action Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex p-1 bg-white rounded-full border border-[#e8e8eb]">
            <button
              onClick={() => setTab('videos')}
              className={`px-5 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-colors ${
                tab === 'videos' ? 'bg-[#163a70] text-white' : 'text-[#5f5f66]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Unlisted Video Manager</span>
            </button>
            <button
              onClick={() => setTab('students')}
              className={`px-5 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-colors ${
                tab === 'students' ? 'bg-[#163a70] text-white' : 'text-[#5f5f66]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Registered Students ({pagination.total || students.length})</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-[#5f5f66] bg-white px-4 py-2 rounded-full border border-[#e8e8eb]">
            <ShieldCheck className="w-4 h-4 text-[#163a70]" />
            <span>Unlisted URLs & Student PII encrypted at rest (AES-256-GCM)</span>
          </div>
        </div>

        {toast && (
          <div
            className={`rounded-2xl p-4 border text-xs flex items-center gap-2.5 ${
              toast.type === 'ok'
                ? 'bg-[#bfe9d2]/45 border-[#1f9d61]/30 text-[#171717]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#1f9d61] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-[28px] p-12 text-center text-sm text-[#8e8e93] border border-[#e8e8eb]">
            Loading courses and encrypted records...
          </div>
        ) : tab === 'videos' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Course Selector Sidebar */}
            <aside className="lg:col-span-3 bg-white rounded-[24px] p-5 border border-[#e8e8eb] space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5f5f66] px-2 mb-3">
                Courses ({courses.length})
              </p>
              {courses.map((course) => (
                <button
                  key={course.id}
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setTargetModuleId('');
                  }}
                  className={`w-full text-left px-4 py-3 rounded-2xl transition-all flex items-center justify-between ${
                    activeCourse?.id === course.id
                      ? 'bg-[#163a70] text-white shadow-sm'
                      : 'bg-[#f4f4f5] hover:bg-[#efeff1] text-[#171717]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">{course.title}</p>
                    <p
                      className={`text-[10px] ${
                        activeCourse?.id === course.id ? 'text-white/75' : 'text-[#8e8e93]'
                      }`}
                    >
                      {course.modules.length} module(s) · {course._count.enrollments} enrolled
                    </p>
                  </div>
                </button>
              ))}
            </aside>

            {/* Module & Video Link Editor */}
            <div className="lg:col-span-9 space-y-6">
              {previewLesson && (
                <div className="bg-white rounded-[24px] p-5 border border-[#e8e8eb] space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#163a70] uppercase tracking-wider">
                      Admin Preview: {previewLesson.title}
                    </p>
                    <button
                      onClick={() => setPreviewLesson(null)}
                      className="text-xs font-semibold text-[#5f5f66] hover:text-[#171717]"
                    >
                      Close Preview
                    </button>
                  </div>
                  <SecureVideoPlayer
                    videoId={previewLesson.videoId}
                    title={previewLesson.title}
                  />
                </div>
              )}

              {activeCourse && (
                <>
                  {/* Modules & Lessons List */}
                  <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#e8e8eb] space-y-6">
                    <div>
                      <span className="text-xs font-mono text-[#163a70] bg-[#ebf1fa] px-2.5 py-1 rounded-md">
                        {activeCourse.category}
                      </span>
                      <h2 className="text-2xl font-bold mt-2">{activeCourse.title}</h2>
                    </div>

                    {activeCourse.modules.map((mod, mIdx) => (
                      <div
                        key={mod.id}
                        className="bg-[#f4f4f5] rounded-[20px] p-5 border border-[#e8e8eb] space-y-4"
                      >
                        <div>
                          <h3 className="text-sm font-bold text-[#171717]">
                            Module {mIdx + 1}: {mod.title}
                          </h3>
                          {mod.description && (
                            <p className="text-xs text-[#5f5f66] mt-0.5">{mod.description}</p>
                          )}
                        </div>

                        <div className="space-y-3">
                          {mod.lessons.map((lesson) => (
                            <div
                              key={lesson.id}
                              className="bg-white rounded-2xl p-4 border border-[#e8e8eb] space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-sm font-bold text-[#171717]">
                                    {lesson.title}
                                  </p>
                                  <p className="text-[11px] text-[#8e8e93]">
                                    Current YouTube ID:{' '}
                                    <code className="font-mono text-[#163a70]">
                                      {lesson.videoLink?.youtubeVideoId || 'Not assigned'}
                                    </code>
                                  </p>
                                </div>
                                {lesson.videoLink?.youtubeVideoId ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const videoId = lesson.videoLink?.youtubeVideoId;
                                      if (videoId) {
                                        setPreviewLesson({
                                          title: lesson.title,
                                          videoId,
                                        });
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-full bg-[#f4f4f5] hover:bg-[#e8e8eb] text-xs font-semibold flex items-center gap-1.5"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Test Player</span>
                                  </button>
                                ) : null}
                              </div>

                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={urlDrafts[lesson.id] ?? ''}
                                  onChange={(e) =>
                                    setUrlDrafts((prev) => ({
                                      ...prev,
                                      [lesson.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Paste unlisted YouTube URL (https://youtu.be/...) or 11-char ID"
                                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-xs font-mono text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveVideoLink(lesson)}
                                  disabled={savingLessonId === lesson.id}
                                  className="px-5 py-2.5 rounded-xl bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>
                                    {savingLessonId === lesson.id ? 'Saving...' : 'Update Link'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Module & Add Lesson Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <form
                      onSubmit={handleAddModule}
                      className="bg-white rounded-[24px] p-6 border border-[#e8e8eb] space-y-3"
                    >
                      <h4 className="text-sm font-bold flex items-center gap-2">
                        <Plus className="w-4 h-4 text-[#163a70]" />
                        <span>Add New Module to {activeCourse.title}</span>
                      </h4>
                      <input
                        type="text"
                        required
                        value={newModuleTitle}
                        onChange={(e) => setNewModuleTitle(e.target.value)}
                        placeholder="Module title (e.g. Unit 2: Financial Ratios)"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-xs focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                      />
                      <button
                        type="submit"
                        disabled={creating}
                        className="px-5 py-2.5 rounded-full bg-[#171717] text-white text-xs font-bold"
                      >
                        Create Module
                      </button>
                    </form>

                    <form
                      onSubmit={handleAddLesson}
                      className="bg-white rounded-[24px] p-6 border border-[#e8e8eb] space-y-3"
                    >
                      <h4 className="text-sm font-bold flex items-center gap-2">
                        <Plus className="w-4 h-4 text-[#163a70]" />
                        <span>Add New Lesson + Unlisted Video</span>
                      </h4>
                      <select
                        value={targetModuleId || activeCourse.modules[0]?.id || ''}
                        onChange={(e) => setTargetModuleId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-xs"
                      >
                        {activeCourse.modules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={newLessonTitle}
                        onChange={(e) => setNewLessonTitle(e.target.value)}
                        placeholder="Lesson title"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-xs"
                      />
                      <input
                        type="text"
                        value={newLessonUrl}
                        onChange={(e) => setNewLessonUrl(e.target.value)}
                        placeholder="Unlisted YouTube URL or ID (optional)"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-xs font-mono"
                      />
                      <button
                        type="submit"
                        disabled={creating || activeCourse.modules.length === 0}
                        className="px-5 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold disabled:opacity-50"
                      >
                        Create Lesson
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Registered Students Table */
          <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#e8e8eb] overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-xl font-bold">Registered Students & Enrollments</h2>
                <p className="text-xs text-[#5f5f66]">
                  Student contact details remain encrypted at rest until explicitly inspected (audited).
                </p>
              </div>
              <span className="text-xs font-semibold text-[#5f5f66]">
                Showing {students.length === 0 ? 0 : pagination.offset + 1}–
                {pagination.offset + students.length} of {pagination.total || students.length}
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e8e8eb] text-[#8e8e93] uppercase tracking-wider">
                  <th className="py-3 pr-4">Student</th>
                  <th className="py-3 pr-4">Program / Mode</th>
                  <th className="py-3 pr-4">Contact PII (On-Demand)</th>
                  <th className="py-3 pr-4">Address (Audited)</th>
                  <th className="py-3">Enrolled Courses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8e8eb]">
                {students.map((st) => {
                  const pii = revealedPii[st.id];
                  return (
                    <tr key={st.id}>
                      <td className="py-3.5 pr-4">
                        <p className="font-bold text-[#171717]">{st.name || 'Unnamed'}</p>
                        <p className="text-[#5f5f66]">{st.email}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="px-2.5 py-1 rounded-full bg-[#ebf1fa] text-[#163a70] font-semibold">
                          {st.targetProgram || 'Pending'} · {st.preferredMode || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-[#5f5f66]">
                        {!st.hasProfile ? (
                          'Profile incomplete'
                        ) : pii ? (
                          <div className="space-y-1">
                            <p className="text-[#171717] font-semibold">
                              {pii.phone || pii.maskedPhone || 'Not provided'}
                            </p>
                            {pii.guardianName && (
                              <p className="text-[11px] font-sans text-[#5f5f66]">
                                Guardian: {pii.guardianName}
                              </p>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleStudentPii(st.id)}
                              className="text-[10px] font-sans font-bold text-[#163a70] hover:underline"
                            >
                              Hide PII
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={loadingPiiId === st.id}
                            onClick={() => handleToggleStudentPii(st.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f4f4f5] hover:bg-[#e8e8eb] text-[#163a70] font-sans text-[11px] font-bold disabled:opacity-50"
                          >
                            <Eye className="w-3 h-3" />
                            <span>
                              {loadingPiiId === st.id ? 'Decrypting...' : 'Reveal Contact PII'}
                            </span>
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-[#5f5f66] max-w-xs">
                        {!st.hasProfile
                          ? 'Profile incomplete'
                          : pii
                          ? pii.address || 'Not provided'
                          : 'Encrypted (click Reveal)'}
                      </td>
                    <td className="py-3.5">
                      {st.enrollmentRecords && st.enrollmentRecords.length > 0 ? (
                        <div className="flex flex-col gap-1.5">
                          {st.enrollmentRecords.map((enr) => {
                            const isActive = enr.status === 'ACTIVE';
                            const isPending = enr.status === 'PENDING';
                            return (
                              <div
                                key={enr.id}
                                className="flex flex-wrap items-center justify-between gap-2 bg-[#f4f4f5] px-2.5 py-1.5 rounded-xl border border-[#e8e8eb]"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[#171717]">
                                    {enr.courseTitle}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isActive
                                        ? 'bg-[#bfe9d2] text-[#1f9d61]'
                                        : isPending
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-red-100 text-red-700'
                                    }`}
                                  >
                                    {enr.status}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  {enr.status !== 'ACTIVE' && (
                                    <button
                                      type="button"
                                      disabled={updatingEnrollmentId === enr.id}
                                      onClick={() => handleUpdateEnrollmentStatus(enr.id, 'ACTIVE')}
                                      className="px-2.5 py-1 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-[10px] font-bold disabled:opacity-50"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {enr.status === 'ACTIVE' && (
                                    <button
                                      type="button"
                                      disabled={updatingEnrollmentId === enr.id}
                                      onClick={() => handleUpdateEnrollmentStatus(enr.id, 'SUSPENDED')}
                                      className="px-2.5 py-1 rounded-full bg-white hover:bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold disabled:opacity-50"
                                    >
                                      Suspend
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : st.enrolledCourses.length > 0 ? (
                        st.enrolledCourses.join(', ')
                      ) : (
                        'None yet'
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>

            {pagination.total > studentLimit && (
              <div className="mt-5 pt-4 border-t border-[#e8e8eb] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={studentOffset === 0 || loading}
                  onClick={() => {
                    setRevealedPii({});
                    setStudentOffset((prev) => Math.max(0, prev - studentLimit));
                  }}
                  className="px-4 py-2 rounded-full border border-[#e8e8eb] font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-[#5f5f66] font-medium">
                  Page {Math.floor(studentOffset / studentLimit) + 1} of{' '}
                  {Math.max(1, Math.ceil(pagination.total / studentLimit))}
                </span>
                <button
                  type="button"
                  disabled={!pagination.hasMore || loading}
                  onClick={() => {
                    setRevealedPii({});
                    setStudentOffset((prev) => prev + studentLimit);
                  }}
                  className="px-4 py-2 rounded-full bg-[#163a70] text-white font-semibold hover:bg-[#0f2a54] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
