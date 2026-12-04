'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PhoneCall, Plus, MessageSquare } from 'lucide-react';
import { INSTITUTE_INFO } from '@/data/content';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

interface EnquiryRow {
  id: string;
  enquiryCode: string;
  studentName: string;
  phone: string;
  email: string | null;
  source: string;
  courseInterested: string;
  preferredMode: string | null;
  status: string;
  inCallQueue: boolean;
  callPriority: string;
  enquiryDate: string;
  followUpDate: string | null;
  followUps: Array<{ id: string; note: string; outcome: string; createdAt: string }>;
}

export default function EnquiriesPanel({ role }: { role: UserRole }) {
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [queueOnly, setQueueOnly] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add Walk-in Enquiry
  const [studentName, setStudentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('WALK_IN');
  const [courseInterested, setCourseInterested] = useState('11th & 12th Commerce');
  const [followUpNoteDraft, setFollowUpNoteDraft] = useState<Record<string, string>>({});

  const loadEnquiries = useCallback(async () => {
    const res = await fetch(`/api/enquiries?callQueue=${queueOnly}`);
    const data = await res.json();
    if (res.ok) setEnquiries(data.enquiries || []);
  }, [queueOnly]);

  useEffect(() => {
    void loadEnquiries();
  }, [loadEnquiries]);

  const handleAddEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName,
        phone,
        email,
        source,
        courseInterested,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStudentName('');
      setPhone('');
      setEmail('');
      setToast({
        type: 'ok',
        text: `Walk-in enquiry saved (${data.enquiry?.enquiryCode}) and synced to ENQUIRY sheet.`,
      });
      await loadEnquiries();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to save enquiry.' });
    }
  };

  const handleUpdateEnquiry = async (
    id: string,
    status: string,
    outcome?: string
  ) => {
    const res = await fetch('/api/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        status,
        outcome: outcome || (followUpNoteDraft[id] ? 'CONNECTED' : undefined),
        followUpNote: followUpNoteDraft[id] || undefined,
      }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Enquiry updated & synced.' });
      await loadEnquiries();
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {role === 'ADMIN' && (
        <PanelCard title="Record Walk-In / Call Admission Enquiry">
          <form onSubmit={handleAddEnquiry} className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            <input
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Student Name"
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone / WhatsApp"
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (optional)"
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="WALK_IN">Walk-In (Campus)</option>
              <option value="PHONE">Phone Call</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="WEBSITE">Website</option>
              <option value="SOCIAL">Social Media</option>
            </select>
            <div className="flex gap-1.5">
              <input
                required
                value={courseInterested}
                onChange={(e) => setCourseInterested(e.target.value)}
                placeholder="Course"
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#163a70] text-white text-xs font-bold shrink-0 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      <PanelCard
        title="Enquiries, Call Queue & Social Connect"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={INSTITUTE_INFO.contact.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold inline-flex items-center gap-1"
            >
              <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Desk
            </a>
            <button
              type="button"
              onClick={() => setQueueOnly((v) => !v)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                queueOnly
                  ? 'bg-[#163a70] text-white border-[#163a70]'
                  : 'bg-white dark:bg-slate-900 border-[#dce3f0] dark:border-slate-700'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              {queueOnly ? 'Showing Call Queue Only' : 'Filter Call Queue'}
            </button>
          </div>
        }
      >
        {enquiries.length === 0 ? (
          <EmptyState title="No Enquiries Found" description="Admission enquiries from walk-ins and website /admission appear here." />
        ) : (
          <div className="space-y-3">
            {enquiries.map((e) => (
              <div
                key={e.id}
                className="p-4 rounded-2xl border border-[#dce3f0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{e.studentName}</span>
                    <span className="font-mono text-[11px] text-[#768294]">{e.enquiryCode}</span>
                    <StatusBadge status={e.status} />
                    <StatusBadge status={e.source} />
                  </div>
                  <p className="text-[#4b5565] dark:text-slate-400">
                    Phone: <strong className="font-mono">{e.phone}</strong> · Course:{' '}
                    <strong>{e.courseInterested}</strong>
                  </p>
                  {e.followUps[0] && (
                    <p className="text-[11px] text-[#163a70]">
                      Latest Call Note: {e.followUps[0].note} ({e.followUps[0].outcome})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={followUpNoteDraft[e.id] ?? ''}
                    onChange={(ev) =>
                      setFollowUpNoteDraft((p) => ({ ...p, [e.id]: ev.target.value }))
                    }
                    placeholder="Call follow-up note..."
                    className="px-3 py-1.5 rounded-lg bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
                  />
                  <select
                    value={e.status}
                    onChange={(ev) => void handleUpdateEnquiry(e.id, ev.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs font-bold"
                  >
                    <option value="NEW">NEW</option>
                    <option value="CONTACTED">CONTACTED</option>
                    <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
                    <option value="FOLLOW_UP">FOLLOW_UP</option>
                    <option value="CONVERTED">CONVERTED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelCard>
    </div>
  );
}
