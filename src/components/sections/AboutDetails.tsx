'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { VISION_MISSION } from '../../data/content';
import { StaggerGrid, StaggerItem } from '../motion/LerovaMotion';
import { SectionHeader } from '../ui/SectionHeader';

/**
 * Vision and Mission editorial block showcased exclusively on /about.
 */
export default function AboutDetails() {
  return (
    <section className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        <SectionHeader
          eyebrow="VISION & MISSION"
          title="Purpose-Driven Education Built Around Every Student."
          highlight="Why parents and learners across Bikaner trust our approach year after year."
          cta={{ label: 'Enquire Today', href: '/contact' }}
        />

        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-10" stagger={0.1}>
          {VISION_MISSION.map((item, idx) => {
            const isNavy = idx === 1;
            return (
              <StaggerItem
                key={item.title}
                className={`rounded-[24px] p-7 sm:p-9 border flex flex-col justify-between ${
                  isNavy
                    ? 'bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white border-[#163a70] shadow-lg shadow-[#0d2244]/15'
                    : 'bg-[#f2f5fb] hover:bg-white text-[#111318] border-[#dce3f0]'
                }`}
              >
                <div>
                  <span
                    className={`inline-block text-xs font-mono font-semibold px-3 py-1 rounded-md border mb-5 ${
                      isNavy
                        ? 'bg-white/15 text-white border-white/20'
                        : 'bg-white text-[#163a70] border-[#dce3f0]'
                    }`}
                  >
                    {item.tag}
                  </span>

                  <h3
                    className={`text-2xl sm:text-3xl font-bold tracking-tight mb-3 ${
                      isNavy ? 'text-white' : 'text-[#111318]'
                    }`}
                  >
                    {item.title}
                  </h3>

                  <p
                    className={`text-sm sm:text-base leading-relaxed mb-6 ${
                      isNavy ? 'text-white/85' : 'text-[#4b5565]'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-5 border-t border-current/15">
                  {item.highlights.map((bullet) => (
                    <li
                      key={bullet}
                      className={`flex items-start gap-2.5 text-xs sm:text-sm ${
                        isNavy ? 'text-white/90' : 'text-[#111318]'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isNavy ? 'text-white' : 'text-[#163a70]'
                        }`}
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>
    </section>
  );
}
