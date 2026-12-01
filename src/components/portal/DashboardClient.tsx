'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  PlayCircle,
  LogOut,
  ShieldCheck,
  UserCheck,
  BookOpen,
  Plus,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';

interface EnrolledCourse {
  id: string;
  slug: string;
  title: string;
  category: string;
  tag: string;
  description: string;
  totalLessons: number;
  completedLessons: number;
}

interface AvailableCourse {
  id: string;
  slug: string;
  title: string;
  category: string;
  tag: string;
  description: string;
  totalLessons: number;
  enrollmentStatus?: string | null;
}

interface DashboardClientProps {
  user: {
    name: string;
    email: string;
    role: string;
  };
  profile: {
    phone: string;
    address: string;
    targetProgram: string;
    preferredMode: string;
  } | null;
  enrolledCourses: EnrolledCourse[];
  availableCourses: AvailableCourse[];
  accessError?: string;
}

export default function DashboardClient({
  user,
  profile,
  enrolledCourses,
  availableCourses,
  accessError,
}: DashboardClientProps) {
  const router = useRouter();
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleEnroll = async (courseId: string) => {
    setEnrollingId(courseId);
    setStatusNote(null);
    try {
      const res = await fetch('/api/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusNote({
          type: 'ok',
          text: data.message || 'Enrollment request submitted for admin approval.',
        });
        router.refresh();
      } else {
        setStatusNote({
          type: 'err',
          text: data.error || 'Unable to submit enrollment request.',
        });
      }
    } finally {
      setEnrollingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#eeeef0] text-[#171717] pb-16">
      {/* Top Portal Header */}
      <header className="bg-white border-b border-[#e8e8eb] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/images/ikonic-logo.jpg"
              alt="Ikonic Education"
              className="h-9 w-auto object-contain mix-blend-multiply"
            />
            <span className="font-sans font-bold text-base sm:text-lg text-[#171717]">
              Ikonic <span className="text-[#163a70]">Education</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {user.role === 'ADMIN' && (
              <Link
                href="/admin"
                className="px-4 py-2 rounded-full bg-[#171717] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#9bc0ff]" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <Link
              href="/register-profile"
              className="px-4 py-2 rounded-full bg-[#f4f4f5] hover:bg-[#e8e8eb] text-xs font-semibold text-[#171717]"
            >
              Edit Profile
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="px-4 py-2 rounded-full border border-[#e8e8eb] bg-white hover:bg-[#f4f4f5] text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] mx-auto px-4 sm:px-8 pt-8 space-y-8">
        {accessError === 'unauthorized' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Administrator permissions are required to access <code>/admin</code>. You have been returned to your student portal.
            </span>
          </div>
        )}

        {/* Welcome & Encrypted Student Profile Banner */}
        <div className="bg-white rounded-[28px] p-6 sm:p-10 border border-[#e8e8eb] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <span className="inline-block px-3 py-1 rounded-full bg-[#ebf1fa] text-[#163a70] text-xs font-bold uppercase tracking-wider mb-3">
              Student Classroom Portal
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
              Welcome back, {user.name}
            </h1>
            <p className="text-sm text-[#5f5f66] max-w-xl leading-relaxed">
              Access your enrolled online video classes, resume where you left off, and explore additional Ikonic Education coaching courses.
            </p>
          </div>

          <div className="lg:col-span-5 bg-[#f4f4f5] rounded-2xl p-5 border border-[#e8e8eb]">
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#163a70]">
                <UserCheck className="w-4 h-4" />
                <span>Verified Student Profile</span>
              </span>
              <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-[#e8e8eb] text-[#5f5f66]">
                AES-256 Protected
              </span>
            </div>
            {profile ? (
              <div className="space-y-1.5 text-xs text-[#5f5f66]">
                <p>
                  <strong className="text-[#171717]">Program:</strong> {profile.targetProgram} ·{' '}
                  <strong className="text-[#171717]">Mode:</strong> {profile.preferredMode}
                </p>
                <p>
                  <strong className="text-[#171717]">Phone:</strong> {profile.phone}
                </p>
                <p>
                  <strong className="text-[#171717]">Address:</strong> {profile.address}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#5f5f66]">
                Admin account active ({user.email}).
              </p>
            )}
          </div>
        </div>

        {/* Enrolled Courses */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">My Enrolled Classes</h2>
            <span className="text-xs font-semibold text-[#5f5f66]">
              {enrolledCourses.length} active {enrolledCourses.length === 1 ? 'course' : 'courses'}
            </span>
          </div>

          {enrolledCourses.length === 0 ? (
            <div className="bg-white rounded-[24px] p-8 border border-[#e8e8eb] text-center">
              <BookOpen className="w-8 h-8 text-[#163a70] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#171717] mb-1">
                No courses enrolled yet
              </p>
              <p className="text-xs text-[#5f5f66]">
                Choose a course below to unlock its video lessons.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {enrolledCourses.map((course) => {
                const pct =
                  course.totalLessons > 0
                    ? Math.round((course.completedLessons / course.totalLessons) * 100)
                    : 0;
                return (
                  <div
                    key={course.id}
                    className="bg-white rounded-[24px] p-6 border border-[#e8e8eb] flex flex-col justify-between shadow-sm card-motion"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#ebf1fa] text-[#163a70]">
                          {course.category}
                        </span>
                        <span className="text-xs font-mono text-[#5f5f66]">
                          {course.completedLessons}/{course.totalLessons} done
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-[#171717] mb-2">{course.title}</h3>
                      <p className="text-xs text-[#5f5f66] leading-relaxed mb-5">
                        {course.description}
                      </p>
                    </div>

                    <div>
                      <div className="w-full h-2 bg-[#f4f4f5] rounded-full overflow-hidden mb-4">
                        <div
                          className="h-full bg-[#163a70] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <Link
                        href={`/learn/${course.slug}`}
                        className="w-full py-3 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>Open Video Classes</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Available Courses to Enroll */}
        {availableCourses.length > 0 && (
          <section>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-5">
              Other Available Courses & Subjects
            </h2>
            {statusNote && (
              <div
                className={`mb-5 rounded-2xl p-4 border text-xs font-medium ${
                  statusNote.type === 'ok'
                    ? 'bg-[#ebf1fa] border-[#163a70]/20 text-[#111318]'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {statusNote.text}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {availableCourses.map((course) => (
                <div
                  key={course.id}
                  className="bg-[#f4f4f5] rounded-[24px] p-6 border border-[#e8e8eb] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-[#5f5f66] border border-[#e8e8eb]">
                        {course.category}
                      </span>
                      <span className="text-[11px] text-[#5f5f66]">
                        {course.totalLessons} lessons
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#171717] mb-2">{course.title}</h3>
                    <p className="text-xs text-[#5f5f66] leading-relaxed mb-5">
                      {course.description}
                    </p>
                  </div>

                  {user.role === 'ADMIN' ? (
                    <Link
                      href={`/learn/${course.slug}`}
                      className="w-full py-2.5 rounded-full bg-[#171717] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <span>Preview as Admin</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : course.enrollmentStatus === 'PENDING' ? (
                    <span className="w-full py-2.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center">
                      Pending Admin Approval
                    </span>
                  ) : course.enrollmentStatus && course.enrollmentStatus !== 'ACTIVE' ? (
                    <span className="w-full py-2.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center">
                      Enrollment {course.enrollmentStatus}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleEnroll(course.id)}
                      disabled={enrollingId === course.id}
                      className="w-full py-2.5 rounded-full bg-white hover:bg-[#171717] hover:text-white text-[#171717] border border-[#e8e8eb] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {enrollingId === course.id ? 'Requesting...' : 'Request Enrollment'}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
