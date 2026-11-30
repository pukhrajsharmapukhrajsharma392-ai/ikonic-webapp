'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, GraduationCap } from 'lucide-react';
import { TEACHERS } from '../data/content';
import { Reveal, StaggerGrid, StaggerItem, FramerButtonText } from './motion/LerovaMotion';
import { LogoRuleTitle } from './BrandMotifs';

export default function Teachers() {
  return (
    <section id="teachers" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        {/* Section Header */}
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#dce3f0]">
          <div className="max-w-2xl">
            <div className="mb-3">
              <LogoRuleTitle subtitle="OUR TEACHERS" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-sans font-bold text-[#111318] tracking-tight">
              Dedicated Faculty Focused on Student Progress.
            </h2>
            <p className="text-sm sm:text-base text-[#4b5565] mt-3">
              Learn under caring teachers who prioritize concept clarity, personal attention, and regular academic guidance.
            </p>
          </div>

          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111318] hover:bg-[#163a70] text-white text-xs font-semibold transition-all btn-framer self-start md:self-end whitespace-nowrap group"
          >
            <FramerButtonText>Connect With Faculty</FramerButtonText>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </Reveal>

        {/* 5 Teachers Grid in Primary Navy Blue, Black, and White */}
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 pt-10" stagger={0.07}>
          {TEACHERS.map((teacher, idx) => (
            <StaggerItem
              key={idx}
              className="bg-[#f2f5fb] hover:bg-white rounded-[22px] p-5 border border-[#dce3f0] flex flex-col justify-between group hover:shadow-xl hover:shadow-[#0d2244]/10 transition-colors duration-300"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono font-semibold text-[#163a70] bg-white px-2.5 py-1 rounded-md border border-[#dce3f0]">
                    {teacher.tag}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#111318] group-hover:bg-[#163a70] group-hover:text-white transition-all duration-300 border border-[#dce3f0]">
                    {teacher.image ? (
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    ) : (
                      <GraduationCap className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-110" />
                    )}
                  </div>
                </div>

                {teacher.image ? (
                  <div className="relative rounded-[18px] overflow-hidden aspect-[4/5] mb-5 bg-[#0d2244] shadow-sm border-2 border-[#163a70]">
                    <img
                      src={teacher.image}
                      alt={`${teacher.name} — ${teacher.role}`}
                      className="w-full h-full object-cover object-[50%_20%] contrast-[1.03] portrait-zoom"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#091834]/65 via-transparent to-transparent pointer-events-none" />
                    {teacher.badge && (
                      <div className="absolute bottom-3 left-3 bg-[#163a70] text-white px-2.5 py-1 rounded-full text-[10px] font-bold shadow-sm border border-white/25 animate-float-gentle">
                        {teacher.badge}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[18px] bg-white border border-[#dce3f0] p-6 mb-5 flex items-center justify-center aspect-[4/5]">
                    <div
                      className={`w-20 h-20 rounded-full ${teacher.accent} flex items-center justify-center font-serif italic text-3xl font-bold shadow-sm portrait-zoom`}
                    >
                      {teacher.initials}
                    </div>
                  </div>
                )}

                <h3 className="text-lg font-bold text-[#111318] mb-1 group-hover:text-[#163a70] transition-colors">
                  {teacher.name}
                </h3>
                <p className="text-xs font-semibold text-[#163a70] mb-2">
                  {teacher.role}
                </p>
                <p className="text-xs text-[#4b5565] leading-relaxed">
                  {teacher.note}
                </p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>
    </section>
  );
}
