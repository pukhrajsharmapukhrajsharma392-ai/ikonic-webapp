'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Compass, HeartHandshake, BookOpenCheck } from 'lucide-react';
import { INSTITUTE_INFO } from '../data/content';
import { Reveal, StaggerGrid, StaggerItem, FramerButtonText } from './motion/LerovaMotion';
import { LogoCrescentWatermark, LogoRuleTitle } from './BrandMotifs';

export default function AboutInstitute() {
  return (
    <section id="about" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        {/* Section Heading & Editorial Intro */}
        <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start pb-10 border-b border-[#dce3f0]">
          <div className="lg:col-span-3">
            <LogoRuleTitle subtitle="ABOUT THE INSTITUTE" />
          </div>

          <div className="lg:col-span-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-sans font-bold text-[#111318] leading-snug tracking-tight mb-4">
                A Trusted Tutorial Institute in Bikaner Since 2016.{' '}
                <span className="text-[#163a70] font-normal">
                  Focused on interactive teaching, concept clarity, and helping students build a positive attitude toward their studies and grades.
                </span>
              </h2>
              <p className="text-sm sm:text-base text-[#4b5565] leading-relaxed">
                Located in JNV Colony, Bikaner, Ikonic Education supports Class 11th & 12th (Arts & Commerce) students as well as higher education learners. Beyond regular classroom studies, students gain real-world exposure and confidence through sports events, educational trips, and engaging activities.
              </p>
            </div>

            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111318] hover:bg-[#163a70] text-white text-xs font-semibold transition-all btn-framer shrink-0 self-start md:self-end whitespace-nowrap group"
            >
              <FramerButtonText>Explore Services</FramerButtonText>
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </Reveal>

        {/* Owner & Director Highlight (Primary Navy Blue) + Institute Pillars */}
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-10" stagger={0.09}>
          <StaggerItem className="lg:col-span-5 bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white rounded-[24px] p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden group shadow-lg shadow-[#0d2244]/15">
            <LogoCrescentWatermark
              light
              className="absolute -right-8 -top-8 w-52 h-52 opacity-55 pointer-events-none transition-transform duration-700 group-hover:rotate-6"
            />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <span className="text-xs font-mono font-medium text-white bg-white/15 px-3 py-1 rounded-md border border-white/20">
                  {'{ owner & director }'}
                </span>
                <span className="text-xs font-semibold bg-[#111318] text-white px-3 py-1 rounded-full border border-white/15">
                  Bikaner · Est. 2016
                </span>
              </div>

              <div className="flex items-center gap-4 mb-5">
                <div className="w-20 h-24 rounded-2xl overflow-hidden border-2 border-white shadow-lg shrink-0 bg-[#111318]">
                  <img
                    src={INSTITUTE_INFO.director.image}
                    alt={`${INSTITUTE_INFO.director.name} — ${INSTITUTE_INFO.director.role}`}
                    className="w-full h-full object-cover object-[50%_20%] portrait-zoom"
                  />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {INSTITUTE_INFO.director.name}
                  </h3>
                  <p className="text-xs font-semibold text-white/80 uppercase tracking-wider mt-0.5">
                    {INSTITUTE_INFO.director.role}
                  </p>
                </div>
              </div>

              <p className="text-sm text-white/90 leading-relaxed">
                {INSTITUTE_INFO.director.description}
              </p>
            </div>

            <div className="relative z-10 mt-8 pt-5 border-t border-white/20 flex items-center justify-between text-xs text-white/80">
              <span>Dedicated academic leadership</span>
              <Link
                href="/about#teachers"
                className="text-white font-semibold hover:underline inline-flex items-center gap-1 group/link"
              >
                <span>Meet Our Teachers</span>
                <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
              </Link>
            </div>
          </StaggerItem>

          {/* 3 Supporting Institute Cards in Navy / Black / White */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            <StaggerItem className="bg-[#f2f5fb] hover:bg-white rounded-[22px] p-6 border border-[#dce3f0] flex flex-col justify-between transition-colors hover:shadow-lg hover:shadow-[#0d2244]/10 group">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-[#163a70] text-white flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110">
                  <BookOpenCheck className="w-5 h-5" />
                </div>
                <h4 className="text-lg font-bold text-[#111318] mb-2">Concept Clarity</h4>
                <p className="text-xs sm:text-sm text-[#4b5565] leading-relaxed">
                  Interactive classroom teaching that ensures students understand foundational ideas before moving forward.
                </p>
              </div>
              <span className="mt-6 text-[11px] font-mono text-[#163a70] font-semibold">{'{ clarity }'}</span>
            </StaggerItem>

            <StaggerItem className="bg-[#f2f5fb] hover:bg-white rounded-[22px] p-6 border border-[#dce3f0] flex flex-col justify-between transition-colors hover:shadow-lg hover:shadow-[#0d2244]/10 group">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-[#111318] text-white flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <h4 className="text-lg font-bold text-[#111318] mb-2">Attitude & Grades</h4>
                <p className="text-xs sm:text-sm text-[#4b5565] leading-relaxed">
                  Warm mentoring and regular guidance designed to boost confidence, consistency, and academic results.
                </p>
              </div>
              <span className="mt-6 text-[11px] font-mono text-[#163a70] font-semibold">{'{ guidance }'}</span>
            </StaggerItem>

            <StaggerItem className="bg-[#f2f5fb] hover:bg-white rounded-[22px] p-6 border border-[#dce3f0] flex flex-col justify-between transition-colors hover:shadow-lg hover:shadow-[#0d2244]/10 group">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-white border-2 border-[#163a70] text-[#163a70] flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110">
                  <Compass className="w-5 h-5" />
                </div>
                <h4 className="text-lg font-bold text-[#111318] mb-2">Holistic Exposure</h4>
                <p className="text-xs sm:text-sm text-[#4b5565] leading-relaxed">
                  Students enjoy sports events, educational trips, and student activities alongside their academic studies.
                </p>
              </div>
              <span className="mt-6 text-[11px] font-mono text-[#163a70] font-semibold">{'{ growth }'}</span>
            </StaggerItem>
          </div>
        </StaggerGrid>
      </div>
    </section>
  );
}
