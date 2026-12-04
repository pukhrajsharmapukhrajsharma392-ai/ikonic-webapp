'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserCog,
  Layers,
  CheckSquare,
  IndianRupee,
  Calendar,
  Megaphone,
  HardDrive,
  PhoneCall,
  Send,
  BookOpen,
  ClipboardList,
  AlertTriangle,
} from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface OverviewResponse {
  role: UserRole;
  kpis: Record<string, number>;
  recentAdmissions?: Array<{
    id: string;
    name: string | null;
    email: string;
    createdAt: string;
    studentProfile: {
      studentCode: string | null;
      targetProgram: string;
      preferredMode: string;
      enrollmentStatus: string;
    } | null;
  }>;
  upcomingClasses?: Array<{
    id: string;
    subject: string;
    startTime: string;
    endTime: string;
    room: string | null;
    batch: { name: string };
    teacher: { name: string | null } | null;
  }>;
  announcements?: Array<{
    id: string;
    title: string;
    message: string;
    priority: string;
    targetRole: string;
    createdAt: string;
    publishedBy?: { name: string | null; role: string } | null;
  }>;
  children?: Array<{
    id: string;
    name: string | null;
    email: string;
    studentProfile: { studentCode: string | null; targetProgram: string } | null;
    attendanceRecords: Array<{ status: string }>;
  }>;
  ptms?: Array<{
    id: string;
    title: string;
    scheduledAt: string;
    mode: string;
    status: string;
  }>;
  batchPerformance?: Array<{
    id: string;
    name: string;
    code: string;
    courseTitle: string;
    studentCount: number;
    testsCount: number;
    attendanceCount: number;
  }>;
  lastSheetSync?: {
    sheetName: string;
    status: string;
    createdAt: string;
  } | null;
}

export default function OverviewPanel({ role }: { role: UserRole }) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Announcement publisher (Admin / Principal / Teacher)
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annTarget, setAnnTarget] = useState('ALL');
  const [publishing, setPublishing] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ims/overview');
      const json = await res.json();
      if (res.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    setPublishing(true);
    setToast(null);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: annTitle,
          message: annMsg,
          targetRole: annTarget,
          priority: 'NORMAL',
        }),
      });
      const out = await res.json();
      if (res.ok) {
        setAnnTitle('');
        setAnnMsg('');
        setToast({ type: 'ok', text: 'Announcement published & notified.' });
        await loadOverview();
      } else {
        setToast({ type: 'err', text: out.error || 'Failed to publish announcement.' });
      }
    } finally {
      setPublishing(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-2xl bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  const k = data.kpis;
  const canPublishAnnouncement = role === 'ADMIN' || role === 'PRINCIPAL' || role === 'TEACHER';

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Role-Specific Live KPI Grid */}
      {(role === 'ADMIN' || role === 'PRINCIPAL') && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              tone="navy"
              label="Total Active Students"
              value={k.totalStudents ?? 0}
              hint={`${k.openEnquiries ?? 0} active admission enquiries`}
              icon={<Users className="w-5 h-5" />}
            />
            <StatCard
              label="Active Staff & Batches"
              value={`${k.totalStaff ?? 0} Staff · ${k.activeBatches ?? 0} Batches`}
              hint={`${k.pendingLeaves ?? 0} pending leave requests`}
              icon={<UserCog className="w-5 h-5" />}
            />
            <StatCard
              tone={k.todayAttendanceRate >= 75 ? 'success' : 'warning'}
              label="Today's Attendance"
              value={`${k.todayAttendanceRate ?? 0}%`}
              hint={`${k.todayAttendancePresent ?? 0} present · ${k.todayAttendanceAbsent ?? 0} absent`}
              icon={<CheckSquare className="w-5 h-5" />}
            />
            <StatCard
              tone={(k.pendingFeesInr ?? 0) > 0 ? 'warning' : 'default'}
              label="Pending Fees"
              value={`₹${(k.pendingFeesInr ?? 0).toLocaleString('en-IN')}`}
              hint={`Collected total: ₹${(k.totalCollectedInr ?? 0).toLocaleString('en-IN')}`}
              icon={<IndianRupee className="w-5 h-5" />}
            />
          </div>

          {role === 'ADMIN' && (k.driveFailedCount ?? 0) > 0 && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <strong>{k.driveFailedCount} Google Drive course invitation(s)</strong> require manual retry.
                </span>
              </div>
              <Link
                href="/admin/google-drive"
                className="px-4 py-1.5 rounded-full bg-amber-600 text-white text-xs font-bold"
              >
                Review Drive Queue
              </Link>
            </div>
          )}
        </>
      )}

      {role === 'TEACHER' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            tone="navy"
            label="Assigned Batches"
            value={k.assignedBatches ?? 0}
            hint={`${k.assignedStudents ?? 0} enrolled students`}
            icon={<Layers className="w-5 h-5" />}
          />
          <StatCard
            label="Today Attendance Marked"
            value={`${k.todayAttendancePresent ?? 0} P / ${k.todayAttendanceAbsent ?? 0} A`}
            icon={<CheckSquare className="w-5 h-5" />}
          />
          <StatCard
            label="Pending Homework Review"
            value={k.pendingHomeworkReviews ?? 0}
            icon={<ClipboardList className="w-5 h-5" />}
          />
          <StatCard
            label="Upcoming PTMs"
            value={k.upcomingPtms ?? 0}
            icon={<Calendar className="w-5 h-5" />}
          />
        </div>
      )}

      {role === 'STUDENT' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            tone="navy"
            label="Active Courses"
            value={k.activeCourses ?? 0}
            hint={`${k.activeBatches ?? 0} classroom batch(es)`}
            icon={<BookOpen className="w-5 h-5" />}
          />
          <StatCard
            tone={(k.attendanceRate ?? 100) >= 75 ? 'success' : 'warning'}
            label="Overall Attendance"
            value={`${k.attendanceRate ?? 100}%`}
            icon={<CheckSquare className="w-5 h-5" />}
          />
          <StatCard
            label="Pending Fees"
            value={`₹${(k.pendingFeesInr ?? 0).toLocaleString('en-IN')}`}
            hint={`${k.activeHomeworks ?? 0} upcoming homework due`}
            icon={<IndianRupee className="w-5 h-5" />}
          />
          <StatCard
            label="Google Drive Access"
            value={`${k.driveFoldersUnlocked ?? 0} Folders`}
            hint="Purchased Drive materials unlocked"
            icon={<HardDrive className="w-5 h-5" />}
          />
        </div>
      )}

      {role === 'PARENT' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            tone="navy"
            label="Linked Children"
            value={k.linkedChildren ?? 0}
            icon={<Users className="w-5 h-5" />}
          />
          <StatCard
            tone={(k.pendingFeesInr ?? 0) > 0 ? 'warning' : 'success'}
            label="Children Pending Fees"
            value={`₹${(k.pendingFeesInr ?? 0).toLocaleString('en-IN')}`}
            icon={<IndianRupee className="w-5 h-5" />}
          />
          <StatCard
            label="Active Homework"
            value={k.activeHomeworks ?? 0}
            icon={<ClipboardList className="w-5 h-5" />}
          />
          <StatCard
            label="Scheduled PTMs"
            value={k.upcomingPtms ?? 0}
            icon={<Calendar className="w-5 h-5" />}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Summary / Today's Schedule + Recent Admissions */}
        <div className="lg:col-span-7 space-y-6">
          {(role === 'ADMIN' || role === 'PRINCIPAL' || role === 'TEACHER' || role === 'STUDENT') && (
            <PanelCard
              title="Today's Schedule & Daily Summary"
              subtitle={new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
              action={
                <Link
                  href={role === 'TEACHER' ? '/teacher/timetable' : role === 'STUDENT' ? '/student/courses' : '/admin/timetable'}
                  className="text-xs font-bold text-[#163a70] dark:text-blue-400 hover:underline"
                >
                  Full Timetable
                </Link>
              }
            >
              {!data.upcomingClasses || data.upcomingClasses.length === 0 ? (
                <EmptyState
                  title="No Classes Scheduled Today"
                  description="Check the weekly timetable for upcoming sessions or add timetable slots."
                />
              ) : (
                <div className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                  {data.upcomingClasses.map((slot) => (
                    <div
                      key={slot.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#111318] dark:text-white">{slot.subject}</p>
                        <p className="text-[#4b5565] dark:text-slate-400">
                          Batch: {slot.batch.name}
                          {slot.teacher?.name ? ` · ${slot.teacher.name}` : ''}
                          {slot.room ? ` · Room ${slot.room}` : ''}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#eaf0fa] dark:bg-blue-950/60 text-[#163a70] dark:text-blue-300 font-mono font-bold">
                        {slot.startTime} – {slot.endTime}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </PanelCard>
          )}

          {role === 'PARENT' && (
            <PanelCard
              title="Linked Children Summary"
              subtitle="Overview across linked student accounts"
              action={
                <Link href="/parent/children" className="text-xs font-bold text-[#163a70] hover:underline">
                  View Details
                </Link>
              }
            >
              {!data.children || data.children.length === 0 ? (
                <EmptyState
                  title="No Linked Students Found"
                  description="Ask institute administration to link your parent account with your child's student ID."
                />
              ) : (
                <div className="space-y-3">
                  {data.children.map((ch) => {
                    const pres = ch.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
                    const rate =
                      ch.attendanceRecords.length > 0
                        ? Math.round((pres / ch.attendanceRecords.length) * 100)
                        : 100;
                    return (
                      <div
                        key={ch.id}
                        className="rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70 p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-[#111318] dark:text-white">
                            {ch.name || ch.email}
                          </p>
                          <p className="text-xs text-[#4b5565] dark:text-slate-400">
                            ID: {ch.studentProfile?.studentCode || ch.id.slice(0, 8)} · Program:{' '}
                            {ch.studentProfile?.targetProgram || 'General'}
                          </p>
                        </div>
                        <StatusBadge status={`${rate}% Attendance`} />
                      </div>
                    );
                  })}
                </div>
              )}
            </PanelCard>
          )}

          {(role === 'ADMIN' || role === 'PRINCIPAL') && (
            <PanelCard
              title="Recent Admissions"
              subtitle="Newest registered student profiles"
              action={
                role === 'ADMIN' ? (
                  <Link href="/admin/students" className="text-xs font-bold text-[#163a70] hover:underline">
                    Manage Students
                  </Link>
                ) : null
              }
            >
              {!data.recentAdmissions || data.recentAdmissions.length === 0 ? (
                <EmptyState
                  title="No Student Admissions Yet"
                  description="New student registrations and admin admissions appear here automatically."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294]">
                        <th className="py-2 pr-3">ID / Student</th>
                        <th className="py-2 pr-3">Program</th>
                        <th className="py-2 pr-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                      {data.recentAdmissions.map((st) => (
                        <tr key={st.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-bold text-[#111318] dark:text-white">
                              {st.name || 'Student'}
                            </p>
                            <p className="text-[11px] text-[#768294]">
                              {st.studentProfile?.studentCode || st.email}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3">
                            {st.studentProfile?.targetProgram || '—'} ·{' '}
                            {st.studentProfile?.preferredMode || '—'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <StatusBadge status={st.studentProfile?.enrollmentStatus || 'PENDING'} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </PanelCard>
          )}
        </div>

        {/* Right Column: Announcements + Quick Integrations Status */}
        <div className="lg:col-span-5 space-y-6">
          <PanelCard
            title="Institute Announcements"
            subtitle="Live notices & updates"
            action={<Megaphone className="w-4 h-4 text-[#163a70]" />}
          >
            {canPublishAnnouncement && (
              <form
                onSubmit={handlePublishAnnouncement}
                className="mb-5 p-3.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={annMsg}
                  onChange={(e) => setAnnMsg(e.target.value)}
                  placeholder="Write update for students, parents, or staff..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={annTarget}
                    onChange={(e) => setAnnTarget(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
                  >
                    <option value="ALL">Everyone (All Roles)</option>
                    <option value="STUDENT">Students Only</option>
                    <option value="PARENT">Parents Only</option>
                    <option value="TEACHER">Teachers Only</option>
                    <option value="STAFF">All Staff</option>
                  </select>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="px-4 py-1.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3 h-3" />
                    <span>{publishing ? 'Sending...' : 'Post Notice'}</span>
                  </button>
                </div>
              </form>
            )}

            {!data.announcements || data.announcements.length === 0 ? (
              <EmptyState
                title="No Announcements Posted"
                description="Official notices, holiday updates, and exam alerts appear here."
              />
            ) : (
              <div className="space-y-3">
                {data.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#dce3f0] dark:border-slate-800 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-xs font-bold text-[#111318] dark:text-white">{a.title}</p>
                      <StatusBadge status={a.targetRole} />
                    </div>
                    <p className="text-xs text-[#4b5565] dark:text-slate-400">{a.message}</p>
                    <p className="text-[10px] text-[#768294] mt-2">
                      {new Date(a.createdAt).toLocaleString()}
                      {a.publishedBy?.name ? ` · By ${a.publishedBy.name}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </PanelCard>

          {(role === 'ADMIN' || role === 'PRINCIPAL') && (
            <PanelCard title="Batch Performance & Sync Status">
              <div className="space-y-3">
                {data.batchPerformance?.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#dce3f0] dark:border-slate-800 last:border-0"
                  >
                    <div>
                      <p className="font-bold">{b.name}</p>
                      <p className="text-[11px] text-[#768294]">{b.courseTitle}</p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#163a70] dark:text-blue-400">
                      {b.studentCount} students · {b.testsCount} tests
                    </span>
                  </div>
                ))}

                {role === 'ADMIN' && (
                  <div className="pt-2 flex items-center justify-between text-xs">
                    <span className="text-[#4b5565] dark:text-slate-400">
                      Google Sheets Sync:{' '}
                      <strong>
                        {data.lastSheetSync
                          ? `${data.lastSheetSync.sheetName} (${data.lastSheetSync.status})`
                          : 'Not synced yet'}
                      </strong>
                    </span>
                    <Link
                      href="/admin/google-sheets"
                      className="text-xs font-bold text-[#163a70] hover:underline flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Sync Now
                    </Link>
                  </div>
                )}
              </div>
            </PanelCard>
          )}
        </div>
      </div>
    </div>
  );
}
