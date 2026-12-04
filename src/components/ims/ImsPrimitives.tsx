'use client';

import React from 'react';
import { motion } from 'framer-motion';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'navy' | 'success' | 'warning';
}) {
  const toneClasses =
    tone === 'navy'
      ? 'bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white border-[#163a70]'
      : tone === 'success'
      ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-900/60'
      : tone === 'warning'
      ? 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-900/60'
      : 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-[#dce3f0] dark:border-slate-800';

  const labelClasses =
    tone === 'navy' ? 'text-white/75' : 'text-[#4b5565] dark:text-slate-400';
  const valueClasses =
    tone === 'navy' ? 'text-white' : 'text-[#111318] dark:text-white';
  const hintClasses =
    tone === 'navy' ? 'text-white/70' : 'text-[#768294] dark:text-slate-400';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`rounded-2xl border p-5 shadow-sm transition-shadow hover:shadow-md ${toneClasses}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-semibold uppercase tracking-wider ${labelClasses}`}>
            {label}
          </p>
          <p className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${valueClasses}`}>
            {value}
          </p>
          {hint && <p className={`mt-1 text-xs ${hintClasses}`}>{hint}</p>}
        </div>
        {icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              tone === 'navy'
                ? 'bg-white/15 text-white'
                : 'bg-[#eaf0fa] dark:bg-slate-800 text-[#163a70] dark:text-blue-300'
            }`}
          >
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function PanelCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-[#dce3f0] dark:border-slate-800 p-5 sm:p-6 shadow-sm ${className}`}
    >
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            {title && (
              <h2 className="text-base sm:text-lg font-bold text-[#111318] dark:text-white tracking-tight">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[#4b5565] dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({
  status,
}: {
  status: string;
}) {
  const s = (status || '').toUpperCase();
  let classes =
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  if (
    [
      'ACTIVE',
      'PRESENT',
      'PAID',
      'VERIFIED',
      'GRANTED',
      'COMPLETED',
      'APPROVED',
      'SUCCESS',
      'CONVERTED',
      'SENT',
    ].includes(s)
  ) {
    classes =
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  } else if (
    ['PENDING', 'PARTIAL', 'IN_PROGRESS', 'SCHEDULED', 'FOLLOW_UP', 'SUBMITTED', 'LATE', 'DEMO_SCHEDULED', 'CONTACTED', 'NEW', 'SKIPPED'].includes(s)
  ) {
    classes =
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  } else if (
    ['ABSENT', 'SUSPENDED', 'OVERDUE', 'FAILED', 'REJECTED', 'REVOKED', 'CANCELLED', 'REFUNDED', 'HIGH'].includes(s)
  ) {
    classes = 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300';
  } else if (['LOW', 'EXCUSED', 'REVIEWED', 'UPCOMING'].includes(s)) {
    classes =
      'bg-[#eaf0fa] text-[#163a70] dark:bg-blue-950/60 dark:text-blue-300';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight ${classes}`}
    >
      {status}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#dce3f0] dark:border-slate-700 p-8 text-center">
      <p className="text-sm font-bold text-[#111318] dark:text-white">{title}</p>
      <p className="text-xs text-[#4b5565] dark:text-slate-400 mt-1 max-w-md mx-auto">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { type: 'ok' | 'err'; text: string } | null;
  onDismiss?: () => void;
}) {
  if (!toast) return null;
  return (
    <div
      className={`rounded-xl px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
        toast.type === 'ok'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
          : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
      }`}
    >
      <span>{toast.text}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="underline font-semibold">
          Dismiss
        </button>
      )}
    </div>
  );
}
