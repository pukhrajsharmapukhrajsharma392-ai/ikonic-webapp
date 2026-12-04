'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  Users,
  UserCog,
  BookOpen,
  Layers,
  CheckSquare,
  CalendarClock,
  IndianRupee,
  PhoneCall,
  BarChart3,
  FileSpreadsheet,
  HardDrive,
  ShieldAlert,
  Settings,
  ClipboardList,
  Award,
  KeyRound,
  User,
  Bell,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Baby,
  CalendarHeart,
} from 'lucide-react';
import type { UserRole } from '@/types/next-auth';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

function getNavItems(role: UserRole): NavItem[] {
  if (role === 'ADMIN') {
    return [
      { label: 'Dashboard', href: '/admin/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { label: 'Students', href: '/admin/students', icon: <Users className="w-4 h-4" /> },
      { label: 'Staff & Leave', href: '/admin/staff', icon: <UserCog className="w-4 h-4" /> },
      { label: 'Courses & Videos', href: '/admin/courses', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Batches', href: '/admin/batches', icon: <Layers className="w-4 h-4" /> },
      { label: 'Attendance', href: '/admin/attendance', icon: <CheckSquare className="w-4 h-4" /> },
      { label: 'Timetable', href: '/admin/timetable', icon: <CalendarClock className="w-4 h-4" /> },
      { label: 'Fees & Reminders', href: '/admin/fees', icon: <IndianRupee className="w-4 h-4" /> },
      { label: 'Enquiries & Calls', href: '/admin/enquiries', icon: <PhoneCall className="w-4 h-4" /> },
      { label: 'Reports & PTM', href: '/admin/reports', icon: <BarChart3 className="w-4 h-4" /> },
      { label: 'Google Sheets', href: '/admin/google-sheets', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { label: 'Google Drive', href: '/admin/google-drive', icon: <HardDrive className="w-4 h-4" /> },
      { label: 'Security & Logs', href: '/admin/security', icon: <ShieldAlert className="w-4 h-4" /> },
      { label: 'Settings & 2FA', href: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
    ];
  }

  if (role === 'PRINCIPAL') {
    return [
      { label: 'Institute Dashboard', href: '/principal/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { label: 'Staff & Leave', href: '/admin/staff', icon: <UserCog className="w-4 h-4" /> },
      { label: 'Attendance Reports', href: '/admin/attendance', icon: <CheckSquare className="w-4 h-4" /> },
      { label: 'Fee Reports', href: '/admin/fees', icon: <IndianRupee className="w-4 h-4" /> },
      { label: 'Academic Reports', href: '/admin/reports', icon: <BarChart3 className="w-4 h-4" /> },
      { label: 'Assigned Batches', href: '/teacher/batches', icon: <Layers className="w-4 h-4" /> },
    ];
  }

  if (role === 'TEACHER') {
    return [
      { label: 'Dashboard', href: '/teacher/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { label: 'Assigned Batches', href: '/teacher/batches', icon: <Layers className="w-4 h-4" /> },
      { label: 'Attendance', href: '/teacher/attendance', icon: <CheckSquare className="w-4 h-4" /> },
      { label: 'Homework & Notes', href: '/teacher/homework', icon: <ClipboardList className="w-4 h-4" /> },
      { label: 'Tests & Marks', href: '/teacher/marks', icon: <Award className="w-4 h-4" /> },
      { label: 'Timetable & Leave', href: '/teacher/timetable', icon: <CalendarClock className="w-4 h-4" /> },
    ];
  }

  if (role === 'PARENT') {
    return [
      { label: 'Dashboard', href: '/parent/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { label: 'My Children', href: '/parent/children', icon: <Baby className="w-4 h-4" /> },
      { label: 'Attendance', href: '/parent/attendance', icon: <CheckSquare className="w-4 h-4" /> },
      { label: 'Results & Homework', href: '/parent/results', icon: <Award className="w-4 h-4" /> },
      { label: 'Fees & Receipts', href: '/parent/fees', icon: <IndianRupee className="w-4 h-4" /> },
      { label: 'PTM Schedule', href: '/parent/ptm', icon: <CalendarHeart className="w-4 h-4" /> },
    ];
  }

  return [
    { label: 'Dashboard', href: '/student/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'My Courses', href: '/student/courses', icon: <BookOpen className="w-4 h-4" /> },
    { label: 'Attendance', href: '/student/attendance', icon: <CheckSquare className="w-4 h-4" /> },
    { label: 'Homework & Notes', href: '/student/homework', icon: <ClipboardList className="w-4 h-4" /> },
    { label: 'Test Results', href: '/student/results', icon: <Award className="w-4 h-4" /> },
    { label: 'Fees & Payments', href: '/student/fees', icon: <IndianRupee className="w-4 h-4" /> },
    { label: 'Drive Course Access', href: '/student/course-access', icon: <KeyRound className="w-4 h-4" /> },
    { label: 'Profile & 2FA', href: '/student/profile', icon: <User className="w-4 h-4" /> },
  ];
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  eventType: string;
  isRead: boolean;
  createdAt: string;
}

export default function ImsShell({
  role,
  userName,
  userEmail,
  pageTitle,
  pageSubtitle,
  actions,
  children,
}: {
  role: UserRole;
  userName: string;
  userEmail: string;
  pageTitle: string;
  pageSubtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    const saved = window.localStorage.getItem('ikonic-theme');
    const isDark = saved === 'dark';
    setDarkMode(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/notifications?limit=12')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.notifications) {
          setNotifications(data.notifications);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    window.localStorage.setItem('ikonic-theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', next);
  };

  const markNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    }).catch(() => undefined);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const navItems = getNavItems(role);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-[#dce3f0] dark:border-slate-800">
      <div className="p-4 border-b border-[#dce3f0] dark:border-slate-800 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/ikonic-logo.jpg"
            alt="Ikonic Education"
            className="h-9 w-auto object-contain rounded-md bg-white p-0.5"
          />
          <div className="truncate">
            <p className="font-bold text-sm text-[#111318] dark:text-white tracking-tight truncate">
              IKONIC <span className="text-[#163a70] dark:text-blue-400">EDUCATION</span>
            </p>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#eaf0fa] dark:bg-blue-950 text-[#163a70] dark:text-blue-300">
              {role} Portal
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#4b5565] hover:bg-[#f2f5fb] dark:hover:bg-slate-800"
          aria-label="Close Sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-[#163a70] text-white shadow-sm'
                  : 'text-[#4b5565] dark:text-slate-300 hover:bg-[#f2f5fb] dark:hover:bg-slate-800 hover:text-[#111318] dark:hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#dce3f0] dark:border-slate-800 space-y-2.5">
        <div className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/80">
          <p className="text-xs font-bold text-[#111318] dark:text-white truncate">
            {userName || role}
          </p>
          <p className="text-[11px] text-[#4b5565] dark:text-slate-400 truncate">{userEmail}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#dce3f0] dark:border-slate-700 text-[11px] font-semibold text-[#4b5565] dark:text-slate-300 hover:bg-[#f2f5fb] dark:hover:bg-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Website</span>
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#111318] hover:bg-[#163a70] text-white text-[11px] font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <p className="text-[10px] text-center text-[#768294] dark:text-slate-500 pt-1">
          Technology Partner: <strong className="text-[#163a70] dark:text-blue-400">YUVA TECH AI</strong>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6fa] dark:bg-slate-950 text-[#111318] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-[#dce3f0] dark:border-slate-800 px-4 sm:px-6 lg:px-8 py-3.5 print:hidden">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#dce3f0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#111318] dark:text-white"
                aria-label="Open Navigation"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-[#111318] dark:text-white tracking-tight truncate">
                  {pageTitle}
                </h1>
                {pageSubtitle && (
                  <p className="text-xs text-[#4b5565] dark:text-slate-400 truncate">
                    {pageSubtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {actions}

              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-xl border border-[#dce3f0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#4b5565] dark:text-slate-300 hover:text-[#163a70] transition-colors"
                aria-label="Toggle Light/Dark Mode"
                title="Toggle Light / Dark Mode"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next && unreadCount > 0) {
                      void markNotificationsRead();
                    }
                  }}
                  className="relative p-2 rounded-xl border border-[#dce3f0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#4b5565] dark:text-slate-300 hover:text-[#163a70] transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 shadow-xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-[#dce3f0] dark:border-slate-800">
                      <span className="text-xs font-bold text-[#111318] dark:text-white">
                        Recent Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-[#4b5565] hover:underline"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#dce3f0] dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[#768294] py-6 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="py-2.5">
                            <p className="text-xs font-semibold text-[#111318] dark:text-white">
                              {n.title}
                            </p>
                            <p className="text-[11px] text-[#4b5565] dark:text-slate-400 mt-0.5">
                              {n.message}
                            </p>
                            <p className="text-[10px] text-[#96a0b0] mt-1">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
