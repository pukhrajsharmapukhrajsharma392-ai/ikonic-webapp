'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  Clock,
  BookOpen,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  GraduationCap,
} from 'lucide-react';
import { INSTITUTE_INFO } from '../data/content';
import { Reveal, FramerButtonText } from './motion/LerovaMotion';
import { LogoCrescentWatermark, LogoRuleTitle } from './BrandMotifs';

const SLUG_TO_COURSE_OPTION = {
  '11th-12th-commerce': '11th & 12th Commerce',
  '11th-12th-arts': '11th & 12th Arts',
  bba: 'BBA',
  be: 'BE',
  ca: 'CA',
  commerce: 'Commerce',
  accounts: 'Accounts',
  'ip-cs': 'IP & CS',
  english: 'English',
};

export default function Contact({ initialCourseSlug = '' }) {
  const mappedCourse =
    SLUG_TO_COURSE_OPTION[initialCourseSlug] || '11th & 12th Commerce';

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [course, setCourse] = useState(mappedCourse);
  const [mode, setMode] = useState('Offline Classroom');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    if (initialCourseSlug && SLUG_TO_COURSE_OPTION[initialCourseSlug]) {
      setCourse(SLUG_TO_COURSE_OPTION[initialCourseSlug]);
    }
  }, [initialCourseSlug]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setConfirmation(null);

    if (name.trim().length < 2) {
      setErrorMsg('Please enter at least 2 characters for student or parent name.');
      return;
    }
    if (contact.trim().length < 5) {
      setErrorMsg('Please enter a valid phone number or email for follow-up.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          contact: contact.trim(),
          course,
          mode,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit enquiry. Please try again.');
        return;
      }

      const whatsappText = encodeURIComponent(
        `Hello Ikonic Education (${data.referenceId}), I am ${data.summary.name} (${data.summary.contact}). I would like to enquire about ${data.summary.course} (${data.summary.mode}).${
          message.trim() ? ` Note: ${message.trim()}` : ''
        }`
      );

      setConfirmation({
        referenceId: data.referenceId,
        course: data.summary.course,
        mode: data.summary.mode,
        whatsappUrl: `${INSTITUTE_INFO.contact.whatsappHref}?text=${whatsappText}`,
      });
      setName('');
      setContact('');
      setMessage('');
    } catch {
      setErrorMsg('Network error submitting your enquiry. Please call or WhatsApp directly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        <Reveal className="max-w-2xl mb-10">
          <div className="mb-3">
            <LogoRuleTitle subtitle="CONTACT & ADMISSIONS DESK" />
          </div>
          <h2 className="text-3xl sm:text-5xl font-sans font-bold text-[#111318] tracking-tight mb-3">
            Visit Ikonic Education in Bikaner
          </h2>
          <p className="text-sm sm:text-base text-[#4b5565] leading-relaxed">
            Parents and students are warmly welcome to visit our campus in JNV Colony to meet Rohit Sir and our faculty, discuss course guidance, and confirm current batch timings.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Primary Navy Blue Campus Card */}
          <Reveal
            delay={0.05}
            className="lg:col-span-6 bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden shadow-lg shadow-[#0d2244]/15"
          >
            <LogoCrescentWatermark
              light
              className="absolute -right-10 -bottom-10 w-56 h-56 opacity-45 pointer-events-none"
            />

            <div className="space-y-5 relative z-10">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-white text-[#163a70] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
                    Institute Address
                  </p>
                  <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                    {INSTITUTE_INFO.contact.address}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 pt-4 border-t border-white/15">
                <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
                    Phone & WhatsApp
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={INSTITUTE_INFO.contact.phoneHref}
                      className="text-sm sm:text-base font-semibold text-white hover:underline transition-colors"
                    >
                      {INSTITUTE_INFO.contact.phone}
                    </a>
                    <a
                      href={INSTITUTE_INFO.contact.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-white text-[#163a70] hover:bg-[#111318] hover:text-white transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-4 pt-4 border-t border-white/15">
                <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
                    Class Timings
                  </p>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {INSTITUTE_INFO.contact.timings}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 pt-4 border-t border-white/15">
                <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
                    Mode of Classes
                  </p>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {INSTITUTE_INFO.contact.mode}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={INSTITUTE_INFO.contact.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 rounded-full bg-white hover:bg-[#111318] text-[#111318] hover:text-white text-xs font-bold tracking-wide uppercase flex items-center justify-center gap-2 btn-framer group transition-colors"
              >
                <FramerButtonText>Google Maps</FramerButtonText>
                <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>

              <Link
                href="/login"
                className="w-full py-3.5 px-4 rounded-full bg-[#111318]/80 hover:bg-[#111318] text-white border border-white/25 text-xs font-bold tracking-wide uppercase flex items-center justify-center gap-2 transition-colors group"
              >
                <GraduationCap className="w-4 h-4" />
                <FramerButtonText>Student Portal</FramerButtonText>
              </Link>
            </div>
          </Reveal>

          {/* Right Crisp White/Ice-Navy Enquiry Form */}
          <Reveal
            delay={0.12}
            className="lg:col-span-6 bg-[#f2f5fb] rounded-[24px] p-6 sm:p-8 border border-[#dce3f0] flex flex-col justify-between"
          >
            <div>
              <span className="inline-block text-xs font-mono font-semibold text-[#163a70] bg-white px-2.5 py-1 rounded-md border border-[#dce3f0] mb-4">
                {'{ student & parent enquiry }'}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-[#111318] mb-2">
                Ask About Courses & Batches
              </h3>
              <p className="text-xs sm:text-sm text-[#4b5565] mb-6">
                Submit your academic details to get an enquiry reference and quick WhatsApp connect with Rohit Sir and faculty.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      className="block text-xs font-semibold text-[#111318] mb-1.5"
                      htmlFor="student-name"
                    >
                      Student or Parent Name
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full px-4 py-3 rounded-xl bg-white border border-[#dce3f0] text-sm text-[#111318] placeholder:text-[#96a0b0] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                    />
                  </div>

                  <div>
                    <label
                      className="block text-xs font-semibold text-[#111318] mb-1.5"
                      htmlFor="student-contact"
                    >
                      Phone Number or Email
                    </label>
                    <input
                      id="student-contact"
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="+91 98XXX XXXXX or email"
                      className="w-full px-4 py-3 rounded-xl bg-white border border-[#dce3f0] text-sm text-[#111318] placeholder:text-[#96a0b0] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      className="block text-xs font-semibold text-[#111318] mb-1.5"
                      htmlFor="course-select"
                    >
                      Course / Subject
                    </label>
                    <select
                      id="course-select"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white border border-[#dce3f0] text-sm text-[#111318] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                    >
                      <option value="11th & 12th Commerce">11th & 12th Commerce</option>
                      <option value="11th & 12th Arts">11th & 12th Arts</option>
                      <option value="BBA">BBA</option>
                      <option value="BE">BE</option>
                      <option value="CA">CA</option>
                      <option value="Commerce">Commerce</option>
                      <option value="Accounts">Accounts</option>
                      <option value="IP & CS">IP & CS</option>
                      <option value="English">English</option>
                      <option value="Other">Other Academic Support</option>
                    </select>
                  </div>

                  <div>
                    <label
                      className="block text-xs font-semibold text-[#111318] mb-1.5"
                      htmlFor="mode-select"
                    >
                      Preferred Class Mode
                    </label>
                    <select
                      id="mode-select"
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white border border-[#dce3f0] text-sm text-[#111318] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                    >
                      <option value="Offline Classroom">Offline Classroom</option>
                      <option value="Online Classes">Online Classes</option>
                      <option value="Both / Flexible">Both / Flexible</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-semibold text-[#111318] mb-1.5"
                    htmlFor="enquiry-msg"
                  >
                    Your Message or Question
                  </label>
                  <textarea
                    id="enquiry-msg"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Ask about batch timings, subject syllabus, or visiting hours..."
                    className="w-full px-4 py-3 rounded-xl bg-white border border-[#dce3f0] text-sm text-[#111318] placeholder:text-[#96a0b0] focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-full bg-[#163a70] hover:bg-[#111318] disabled:opacity-60 text-white text-xs font-bold tracking-wider uppercase btn-framer shadow-sm group transition-colors"
                >
                  <FramerButtonText>
                    {submitting ? 'Submitting Enquiry...' : 'Submit Academic Enquiry'}
                  </FramerButtonText>
                </button>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {confirmation && (
                  <div className="p-4 rounded-xl bg-[#eaf0fa] border border-[#163a70]/25 text-xs text-[#111318] space-y-2.5">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#163a70] shrink-0 mt-0.5" />
                      <span>
                        Enquiry recorded (Ref: <strong>{confirmation.referenceId}</strong>) for{' '}
                        <strong>{confirmation.course}</strong> ({confirmation.mode}). Call{' '}
                        <strong>{INSTITUTE_INFO.contact.phone}</strong> or continue on WhatsApp below.
                      </span>
                    </div>
                    <a
                      href={confirmation.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#163a70] text-white font-semibold hover:bg-[#0d2244] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Send Details on WhatsApp</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </form>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
