'use client';

import React, { useState } from 'react';
import PageShell from '@/components/layout/PageShell';
import { CheckCircle2, Send, GraduationCap } from 'lucide-react';

const PROGRAMS = [
  '11th & 12th Commerce',
  '11th & 12th Arts',
  'BBA Coaching & Support',
  'BE Support & Guidance',
  'CA Foundation & Intermediate Support',
  'Commerce Coaching',
  'Accounts Specialization',
  'Informatics Practices (IP) & CS',
  'English Communication & Grammar',
];

export default function AdmissionPage() {
  const [studentName, setStudentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [courseInterested, setCourseInterested] = useState(PROGRAMS[0]);
  const [preferredMode, setPreferredMode] = useState<'OFFLINE' | 'ONLINE' | 'BOTH'>('OFFLINE');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ code?: string; error?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/admission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          phone,
          email,
          courseInterested,
          preferredMode,
          source: 'WEBSITE',
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ error: data.error || 'Could not submit admission enquiry.' });
      } else {
        setResult({ code: data.enquiry?.enquiryCode });
        setStudentName('');
        setPhone('');
        setEmail('');
        setNotes('');
      }
    } catch {
      setResult({ error: 'Network error while submitting admission request.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <section className="px-4 pt-24 sm:pt-28 pb-12">
        <div className="max-w-4xl mx-auto bg-white rounded-[28px] sm:rounded-[36px] border border-[#dce3f0] p-6 sm:p-12 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#eaf0fa] text-[#163a70] flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#163a70]">
                Admission & Counselling
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#111318] tracking-tight">
                Apply for Admission at Ikonic Education
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#4b5565] mb-8">
            Submit your course interest and contact details. Our admission counsellors in JNV Colony, Bikaner will schedule your batch counselling and offline/online demo session.
          </p>

          {result?.code && (
            <div className="mb-6 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Admission Enquiry Confirmed!</p>
                <p className="text-xs mt-1">
                  Reference ID: <code className="font-mono font-bold">{result.code}</code>. Our team will contact you within 24 hours.
                </p>
              </div>
            </div>
          )}

          {result?.error && (
            <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-xs text-red-700">
              {result.error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                  Student Full Name
                </label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                  Phone / WhatsApp Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                  Email Address (for Drive / Portal updates)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                  Preferred Mode
                </label>
                <select
                  value={preferredMode}
                  onChange={(e) =>
                    setPreferredMode(e.target.value as 'OFFLINE' | 'ONLINE' | 'BOTH')
                  }
                  className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                >
                  <option value="OFFLINE">Offline Classroom (JNV Colony, Bikaner)</option>
                  <option value="ONLINE">Online Portal + Drive Course</option>
                  <option value="BOTH">Both (Hybrid Offline + Online)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                Program / Course Interested
              </label>
              <select
                value={courseInterested}
                onChange={(e) => setCourseInterested(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
              >
                {PROGRAMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111318] mb-1.5">
                Additional Notes (School/College Year, Preferred Timings)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any specific subjects or batch preference..."
                className="w-full px-4 py-3 rounded-xl bg-[#f4f6fa] border border-[#dce3f0] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Admission Enquiry'}</span>
            </button>
          </form>
        </div>
      </section>
    </PageShell>
  );
}
