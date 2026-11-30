'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, GraduationCap, MonitorPlay, BookOpenCheck, ShieldCheck } from 'lucide-react';
import { INSTITUTE_STATS, INSTITUTE_INFO } from '../../data/content';
import { Reveal, StaggerGrid, StaggerItem } from '../motion/LerovaMotion';
import { SectionHeader } from '../ui/SectionHeader';
import { ActionButton } from '../ui/ActionButton';

const FEATURED_TRACKS = [
  {
    tag: '{ 11th & 12th school }',
    title: 'Class 11th & 12th (Arts & Commerce)',
    summary:
      'Strong board preparation across Accountancy, Business Studies, Economics, and Humanities — available in offline & online classes.',
    href: '/learn/11th-12th-commerce',
    icon: BookOpenCheck,
    dark: false,
  },
  {
    tag: '{ higher ed & professional }',
    title: 'BBA, BE & CA Preparation',
    summary:
      'Focused academic coaching and mentoring for university students and Chartered Accountancy aspirants in Bikaner.',
    href: '/learn/bba',
    icon: GraduationCap,
    dark: true,
  },
  {
    tag: '{ core & tech subjects }',
    title: 'IP, CS, Accounts & English',
    summary:
      'Practical Informatics Practices & Computer Science by Praveen Sir, English by Neha Ma’am, plus protected online video classes.',
    href: '/learn/ip-cs',
    icon: MonitorPlay,
    dark: false,
  },
];

/**
 * Focused Home-page brand introduction and key offerings overview linking
 * visitors into About, Services, and Contact routes without duplicating full subpages.
 */
export default function HomeOverview() {
  return (
    <>
      {/* Brand Introduction & Verified Institute Snapshot */}
      <section className="px-3 sm:px-4 py-8">
        <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
          <SectionHeader
            eyebrow="INSTITUTE OVERVIEW"
            title="Concept-First Academic Coaching in Bikaner Since 2016."
            highlight="Led by Rohit Sir with personal attention, disciplined practice, and encouraging faculty."
            description="At Ikonic Education in JNV Colony, Bikaner, students learn through clear explanations, two-way discussions, and structured classroom plus online portal classes."
            cta={{ label: 'Read Our Story', href: '/about' }}
          />

          <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-10" stagger={0.07}>
            {INSTITUTE_STATS.map((stat) => (
              <StaggerItem
                key={stat.value}
                className="rounded-[22px] bg-[#f2f5fb] hover:bg-white border border-[#dce3f0] p-5 sm:p-6 transition-colors hover:shadow-lg hover:shadow-[#0d2244]/10"
              >
                <p className="text-xl sm:text-3xl font-bold text-[#163a70] tracking-tight mb-1">
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm text-[#4b5565] font-medium leading-snug">
                  {stat.label}
                </p>
              </StaggerItem>
            ))}
          </StaggerGrid>

          <Reveal
            delay={0.08}
            className="mt-8 rounded-[22px] bg-[#eaf0fa] border border-[#163a70]/20 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <img
                src={INSTITUTE_INFO.director.image}
                alt={`${INSTITUTE_INFO.director.name} — ${INSTITUTE_INFO.director.role}`}
                className="w-12 h-14 rounded-xl object-cover object-[50%_20%] border-2 border-[#163a70] shrink-0"
              />
              <div>
                <p className="text-sm font-bold text-[#111318]">
                  Led by {INSTITUTE_INFO.director.name} · Meet Our 5-Member Faculty
                </p>
                <p className="text-xs text-[#4b5565]">
                  Learn with Rohit Sir, Praveen Sir (IP & CS), Neha Ma’am (English), Tejan Sir, and Ayush Sir.
                </p>
              </div>
            </div>

            <ActionButton
              href="/about#teachers"
              label="Meet Our Team"
              variant="primary"
              className="shrink-0"
            />
          </Reveal>
        </div>
      </section>

      {/* Curated Key Offerings Spotlight */}
      <section className="px-3 sm:px-4 py-8">
        <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
          <SectionHeader
            eyebrow="KEY OFFERINGS"
            title="Nine Academic Tracks Across School, College & Tech."
            highlight="Available in offline Bikaner classrooms and our authenticated student video portal."
            cta={{ label: 'View All 9 Courses', href: '/services' }}
          />

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 pt-10" stagger={0.08}>
            {FEATURED_TRACKS.map((track) => {
              const Icon = track.icon;
              return (
                <StaggerItem
                  key={track.title}
                  className={`rounded-[24px] p-7 border flex flex-col justify-between transition-all ${
                    track.dark
                      ? 'bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white border-[#163a70] shadow-lg shadow-[#0d2244]/15'
                      : 'bg-[#f2f5fb] hover:bg-white text-[#111318] border-[#dce3f0] hover:shadow-xl hover:shadow-[#0d2244]/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span
                        className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-md border ${
                          track.dark
                            ? 'bg-white/15 text-white border-white/20'
                            : 'bg-white text-[#163a70] border-[#dce3f0]'
                        }`}
                      >
                        {track.tag}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          track.dark
                            ? 'bg-white text-[#163a70]'
                            : 'bg-[#163a70] text-white'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>

                    <h3
                      className={`text-xl font-bold mb-2.5 tracking-tight ${
                        track.dark ? 'text-white' : 'text-[#111318]'
                      }`}
                    >
                      {track.title}
                    </h3>

                    <p
                      className={`text-sm leading-relaxed mb-6 ${
                        track.dark ? 'text-white/85' : 'text-[#4b5565]'
                      }`}
                    >
                      {track.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-current/15">
                    <Link
                      href={track.href}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide group ${
                        track.dark ? 'text-white' : 'text-[#163a70]'
                      }`}
                    >
                      <span>Watch Sample Track</span>
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>

                    <Link
                      href="/services"
                      className={`text-xs font-semibold hover:underline ${
                        track.dark ? 'text-white/80' : 'text-[#4b5565]'
                      }`}
                    >
                      All Courses
                    </Link>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>

          <Reveal
            delay={0.1}
            className="mt-8 bg-[#111318] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#163a70] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <p className="text-xs sm:text-sm text-white/85">
                Already enrolled? Sign in to the protected Student Video Portal to resume your lessons and track module completion.
              </p>
            </div>
            <ActionButton
              href="/login"
              label="Student Portal Login"
              variant="white"
              className="shrink-0"
            />
          </Reveal>
        </div>
      </section>
    </>
  );
}
