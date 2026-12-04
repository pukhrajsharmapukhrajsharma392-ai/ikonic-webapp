'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { HardDrive, PlayCircle, ExternalLink, Loader2 } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';

interface AccessPayload {
  enrollments: Array<{
    id: string;
    status: string;
    courseId: string;
    courseSlug: string;
    courseTitle: string;
    category: string;
  }>;
  driveAccesses: Array<{
    id: string;
    courseTitle: string;
    courseSlug: string;
    googleEmail: string;
    status: string;
    grantedAt: string | null;
    lastError: string | null;
    folderName: string | null;
    webViewLink: string | null;
  }>;
}

export default function StudentCourseAccessPanel() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('order_id');
  const [data, setData] = useState<AccessPayload | null>(null);
  const [verifying, setVerifying] = useState(Boolean(orderId));
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAccess = useCallback(async () => {
    const res = await fetch('/api/student/course-access');
    const json = await res.json();
    if (res.ok) setData(json);
  }, []);

  useEffect(() => {
    async function run() {
      if (orderId) {
        setVerifying(true);
        try {
          const vRes = await fetch(`/api/payments/verify?orderId=${encodeURIComponent(orderId)}`);
          const vData = await vRes.json();
          if (vRes.ok && vData.verified) {
            setToast({
              type: 'ok',
              text: `Payment verified (${vData.receiptCode})! Your course & Google Drive folder access (${vData.driveStatus || 'PENDING'}) have been processed.`,
            });
          } else {
            setToast({
              type: 'err',
              text: vData.message || vData.error || 'Payment verification pending.',
            });
          }
        } finally {
          setVerifying(false);
        }
      }
      await loadAccess();
    }
    void run();
  }, [orderId, loadAccess]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {verifying && (
        <PanelCard>
          <div className="flex items-center gap-3 text-xs font-semibold text-[#163a70]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Verifying payment server-to-server with Cashfree and provisioning Google Drive access...</span>
          </div>
        </PanelCard>
      )}

      <PanelCard
        title="Purchased Courses & Google Drive Course Folders"
        subtitle="Automatically unlocked strictly after backend Cashfree payment verification"
        action={<HardDrive className="w-4 h-4 text-[#163a70]" />}
      >
        {!data || data.driveAccesses.length === 0 ? (
          <EmptyState
            title="No Google Drive Course Folders Linked Yet"
            description="When you purchase a course online, Viewer access to that specific course folder is shared automatically with your email."
            action={
              <Link
                href="/courses"
                className="inline-block px-5 py-2.5 rounded-full bg-[#163a70] text-white text-xs font-bold"
              >
                Browse Courses Catalog
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.driveAccesses.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl border border-[#dce3f0] dark:border-slate-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm">{a.courseTitle}</p>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-[#4b5565] dark:text-slate-400">
                  Shared Email: <strong className="font-mono">{a.googleEmail}</strong>
                </p>
                {a.lastError && <p className="text-red-600">{a.lastError}</p>}
                <div className="pt-2 flex flex-wrap gap-2">
                  {a.status === 'GRANTED' && a.webViewLink && (
                    <a
                      href={a.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-full bg-[#163a70] text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Drive Folder
                    </a>
                  )}
                  <Link
                    href={`/learn/${a.courseSlug}`}
                    className="px-4 py-2 rounded-full bg-[#eaf0fa] text-[#163a70] font-bold inline-flex items-center gap-1.5"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Video Lessons
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelCard>

      <PanelCard title="All Course Enrollments">
        {!data || data.enrollments.length === 0 ? (
          <EmptyState
            title="No Enrollments Found"
            description="Enroll or purchase a course from the Courses Catalog."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.enrollments.map((e) => (
              <div
                key={e.id}
                className="p-4 rounded-2xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{e.courseTitle}</span>
                  <StatusBadge status={e.status} />
                </div>
                <p className="text-[#768294]">{e.category}</p>
                {e.status === 'ACTIVE' && (
                  <Link
                    href={`/learn/${e.courseSlug}`}
                    className="inline-flex items-center gap-1.5 text-[#163a70] font-bold hover:underline"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Watch Classes
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </PanelCard>
    </div>
  );
}
