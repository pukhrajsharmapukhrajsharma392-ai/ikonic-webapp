'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Play,
  Lock,
  BookOpen,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import SecureVideoPlayer from './SecureVideoPlayer';

interface LessonOutline {
  id: string;
  title: string;
  summary: string | null;
  durationLabel: string;
}

interface CourseModule {
  id: string;
  title: string;
  description: string | null;
  lessons: LessonOutline[];
}

interface CoursePlayerClientProps {
  course: {
    id: string;
    slug: string;
    title: string;
    category: string;
    description: string;
    modules: CourseModule[];
  };
  isEnrolled: boolean;
  enrollmentStatus?: string;
  initialCompletedIds: string[];
  isAdmin: boolean;
}

interface LoadedLessonStream {
  id: string;
  title: string;
  summary: string | null;
  durationLabel: string;
  moduleTitle: string;
  youtubeVideoId: string | null;
  lastPositionSec: number;
}

export default function CoursePlayerClient({
  course,
  isEnrolled,
  enrollmentStatus = 'NONE',
  initialCompletedIds,
  isAdmin,
}: CoursePlayerClientProps) {
  const router = useRouter();
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    allLessons[0]?.id ?? ''
  );
  const [completedIds, setCompletedIds] = useState<string[]>(initialCompletedIds);
  const [streamData, setStreamData] = useState<LoadedLessonStream | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [requestStatus, setRequestStatus] = useState(enrollmentStatus);

  const loadLesson = useCallback(async (lessonId: string) => {
    if (!lessonId) return;
    setLoadingLesson(true);
    setError('');

    try {
      const res = await fetch(`/api/lessons/${lessonId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to load lesson stream.');
        setStreamData(null);
      } else {
        setStreamData({
          id: data.lesson.id,
          title: data.lesson.title,
          summary: data.lesson.summary,
          durationLabel: data.lesson.durationLabel,
          moduleTitle: data.lesson.moduleTitle,
          youtubeVideoId: data.lesson.youtubeVideoId,
          lastPositionSec: data.progress?.lastPositionSec ?? 0,
        });
      }
    } catch {
      setError('Failed to connect to classroom stream.');
    } finally {
      setLoadingLesson(false);
    }
  }, []);

  useEffect(() => {
    if (isEnrolled && selectedLessonId) {
      loadLesson(selectedLessonId);
    }
  }, [isEnrolled, selectedLessonId, loadLesson]);

  const syncProgress = useCallback(
    async (positionSec: number, completed?: boolean) => {
      if (!selectedLessonId) return;
      try {
        await fetch(`/api/lessons/${selectedLessonId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lastPositionSec: positionSec,
            ...(completed !== undefined ? { completed } : {}),
          }),
        });
        if (completed && !completedIds.includes(selectedLessonId)) {
          setCompletedIds((prev) => [...prev, selectedLessonId]);
        }
      } catch {
        // Non-blocking sync failure
      }
    },
    [selectedLessonId, completedIds]
  );

  const toggleLessonComplete = async () => {
    if (!selectedLessonId) return;
    const isNowComplete = !completedIds.includes(selectedLessonId);
    await fetch(`/api/lessons/${selectedLessonId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: isNowComplete }),
    });
    setCompletedIds((prev) =>
      isNowComplete
        ? [...prev, selectedLessonId]
        : prev.filter((id) => id !== selectedLessonId)
    );
  };

  const handleEnrollNow = async () => {
    setEnrolling(true);
    setError('');
    try {
      const res = await fetch('/api/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId: course.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setRequestStatus(data.enrollment?.status || 'PENDING');
        router.refresh();
      } else {
        setError(data.error || 'Could not submit enrollment request.');
      }
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eeeef0] text-[#171717] pb-14">
      <header className="bg-white border-b border-[#e8e8eb] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="px-3.5 py-2 rounded-full bg-[#f4f4f5] hover:bg-[#e8e8eb] text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Link>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#163a70]">
                {course.category}
              </p>
              <h1 className="text-sm sm:text-base font-bold truncate">{course.title}</h1>
            </div>
          </div>

          {isAdmin && (
            <Link
              href="/admin"
              className="px-4 py-2 rounded-full bg-[#171717] text-white text-xs font-semibold shrink-0"
            >
              Edit Links in Admin
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-6">
        {!isEnrolled ? (
          <div className="max-w-xl mx-auto bg-white rounded-[28px] p-8 border border-[#e8e8eb] text-center shadow-lg mt-8">
            <div className="w-12 h-12 rounded-2xl bg-[#ebf1fa] text-[#163a70] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-6 h-6" />
            </div>
            {requestStatus === 'PENDING' ? (
              <>
                <h2 className="text-2xl font-bold mb-2">Enrollment Pending Admin Approval</h2>
                <p className="text-sm text-[#5f5f66] mb-6">
                  Your enrollment request for <strong>{course.title}</strong> is awaiting verification by Ikonic Education administration before classes unlock.
                </p>
                <Link
                  href="/dashboard"
                  className="inline-flex px-8 py-3.5 rounded-full bg-[#171717] hover:bg-[#163a70] text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Return to Dashboard
                </Link>
              </>
            ) : requestStatus !== 'NONE' && requestStatus !== 'ACTIVE' ? (
              <>
                <h2 className="text-2xl font-bold mb-2">Enrollment {requestStatus}</h2>
                <p className="text-sm text-[#5f5f66] mb-6">
                  Access for <strong>{course.title}</strong> is currently inactive. Please contact Ikonic Education administration for assistance.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex px-8 py-3.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Contact Administration
                </Link>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold mb-2">Request Enrollment in {course.title}</h2>
                <p className="text-sm text-[#5f5f66] mb-6">
                  Submit an enrollment request from your verified student profile. Once approved by an administrator, all unlisted video lessons will unlock.
                </p>
                {error && (
                  <p className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                    {error}
                  </p>
                )}
                <button
                  onClick={handleEnrollNow}
                  disabled={enrolling}
                  className="px-8 py-3.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold uppercase tracking-wider btn-framer disabled:opacity-60"
                >
                  {enrolling ? 'Submitting Request...' : 'Request Course Enrollment'}
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Video Player + Lesson Details */}
            <div className="lg:col-span-8 space-y-5">
              {loadingLesson ? (
                <div className="aspect-video rounded-[24px] bg-[#11151d] text-white flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-7 h-7 animate-spin text-[#9bc0ff]" />
                  <span className="text-xs text-white/75">Loading protected lesson player...</span>
                </div>
              ) : error ? (
                <div className="aspect-video rounded-[24px] bg-white border border-red-200 p-8 flex flex-col items-center justify-center text-center">
                  <AlertCircle className="w-8 h-8 text-red-500 mb-3" />
                  <p className="text-sm font-semibold text-[#171717] mb-1">{error}</p>
                </div>
              ) : streamData?.youtubeVideoId ? (
                <SecureVideoPlayer
                  videoId={streamData.youtubeVideoId}
                  title={streamData.title}
                  initialPositionSec={streamData.lastPositionSec}
                  isCompleted={completedIds.includes(streamData.id)}
                  onProgressSync={syncProgress}
                />
              ) : (
                <div className="aspect-video rounded-[24px] bg-[#171717] text-white p-8 flex flex-col items-center justify-center text-center">
                  <BookOpen className="w-8 h-8 text-[#9bc0ff] mb-3" />
                  <p className="text-sm font-semibold">Video coming soon for this lesson.</p>
                </div>
              )}

              {streamData && (
                <div className="bg-white rounded-[24px] p-6 border border-[#e8e8eb] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#163a70] mb-1">
                      {streamData.moduleTitle} · {streamData.durationLabel}
                    </p>
                    <h2 className="text-xl font-bold text-[#171717] mb-1">{streamData.title}</h2>
                    {streamData.summary && (
                      <p className="text-sm text-[#5f5f66]">{streamData.summary}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={toggleLessonComplete}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-colors ${
                      completedIds.includes(streamData.id)
                        ? 'bg-[#bfe9d2] text-[#1f9d61]'
                        : 'bg-[#171717] hover:bg-[#163a70] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {completedIds.includes(streamData.id)
                        ? 'Completed'
                        : 'Mark as Complete'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Right Module & Lesson Curriculum Sidebar */}
            <aside className="lg:col-span-4 bg-white rounded-[24px] p-5 border border-[#e8e8eb] space-y-5">
              <div className="pb-4 border-b border-[#e8e8eb] flex items-center justify-between">
                <h3 className="font-bold text-base">Course Curriculum</h3>
                <span className="text-xs font-semibold text-[#163a70]">
                  {completedIds.filter((id) => allLessons.some((l) => l.id === id)).length}/
                  {allLessons.length} done
                </span>
              </div>

              <div className="space-y-4">
                {course.modules.map((mod, mIdx) => (
                  <div key={mod.id} className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5f5f66]">
                      Module {mIdx + 1}: {mod.title}
                    </p>
                    <div className="space-y-2">
                      {mod.lessons.map((lesson) => {
                        const isActive = selectedLessonId === lesson.id;
                        const isDone = completedIds.includes(lesson.id);
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => setSelectedLessonId(lesson.id)}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                              isActive
                                ? 'bg-[#163a70] text-white border-[#163a70] shadow-md'
                                : 'bg-[#f4f4f5] hover:bg-[#efeff1] text-[#171717] border-[#e8e8eb]'
                            }`}
                          >
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                isActive
                                  ? 'bg-white text-[#163a70]'
                                  : isDone
                                  ? 'bg-[#bfe9d2] text-[#1f9d61]'
                                  : 'bg-white text-[#171717]'
                              }`}
                            >
                              {isDone && !isActive ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3 h-3 fill-current ml-0.5" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-bold leading-snug">{lesson.title}</p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  isActive ? 'text-white/75' : 'text-[#8e8e93]'
                                }`}
                              >
                                {lesson.durationLabel}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
