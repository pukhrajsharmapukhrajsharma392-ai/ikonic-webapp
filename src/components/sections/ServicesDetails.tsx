'use client';

import React from 'react';
import { CheckCircle2, Layers } from 'lucide-react';
import { SERVICE_PILLARS, ADMISSION_STEPS } from '../../data/content';
import { Reveal, StaggerGrid, StaggerItem } from '../motion/LerovaMotion';
import { SectionHeader } from '../ui/SectionHeader';
import { ActionButton } from '../ui/ActionButton';

/**
 * Learning modalities and onboarding workflow rendered on /services.
 */
export default function ServicesDetails() {
  return (
    <>
      {/* 3 Academic Delivery Modalities */}
      <section className="px-3 sm:px-4 py-8">
        <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
          <SectionHeader
            eyebrow="OUR SERVICES"
            title="Offline Classrooms, Online Portal & Subject Mastery."
            highlight="Flexible coaching built around clarity, convenience, and personal care."
            cta={{ label: 'Talk to Faculty', href: '/contact' }}
          />

          <StaggerGrid className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-10" stagger={0.09}>
            {SERVICE_PILLARS.map((pillar, idx) => {
              const isNavy = idx === 1;
              return (
                <StaggerItem
                  key={pillar.title}
                  className={`rounded-[24px] p-7 border flex flex-col justify-between ${
                    isNavy
                      ? 'bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white border-[#163a70] shadow-lg shadow-[#0d2244]/15'
                      : 'bg-[#f2f5fb] hover:bg-white text-[#111318] border-[#dce3f0] hover:shadow-lg hover:shadow-[#0d2244]/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <span
                        className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-md border ${
                          isNavy
                            ? 'bg-white/15 text-white border-white/20'
                            : 'bg-white text-[#163a70] border-[#dce3f0]'
                        }`}
                      >
                        {pillar.tag}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          isNavy
                            ? 'bg-white text-[#163a70]'
                            : 'bg-[#111318] text-white'
                        }`}
                      >
                        {pillar.badge}
                      </span>
                    </div>

                    <h3
                      className={`text-xl sm:text-2xl font-bold tracking-tight mb-3 ${
                        isNavy ? 'text-white' : 'text-[#111318]'
                      }`}
                    >
                      {pillar.title}
                    </h3>

                    <p
                      className={`text-sm leading-relaxed mb-6 ${
                        isNavy ? 'text-white/85' : 'text-[#4b5565]'
                      }`}
                    >
                      {pillar.description}
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-5 border-t border-current/15">
                    {pillar.features.map((feat) => (
                      <li
                        key={feat}
                        className={`flex items-start gap-2.5 text-xs sm:text-sm ${
                          isNavy ? 'text-white/90' : 'text-[#111318]'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isNavy ? 'text-white' : 'text-[#163a70]'
                          }`}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* 3-Step Admission & Portal Workflow */}
      <section className="px-3 sm:px-4 py-8">
        <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#dce3f0]">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#163a70] mb-2">
                <Layers className="w-3.5 h-3.5" />
                <span>How Enrollment Works</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#111318] tracking-tight">
                Start Classes in Three Simple Steps
              </h2>
            </div>
            <ActionButton href="/contact" label="Ask Batch Timings" variant="primary" />
          </Reveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-8" stagger={0.08}>
            {ADMISSION_STEPS.map((item) => (
              <StaggerItem
                key={item.step}
                className="rounded-[22px] bg-[#f2f5fb] border border-[#dce3f0] p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#163a70] text-white text-xs font-bold mb-4">
                    {item.step}
                  </span>
                  <h3 className="text-lg font-bold text-[#111318] mb-2">{item.title}</h3>
                  <p className="text-sm text-[#4b5565] leading-relaxed">{item.description}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>
    </>
  );
}
