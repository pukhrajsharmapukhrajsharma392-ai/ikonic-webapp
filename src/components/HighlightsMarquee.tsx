'use client';

import React from 'react';
import { Reveal } from './motion/LerovaMotion';

const HIGHLIGHTS = [
  '11th & 12th Commerce',
  '11th & 12th Arts',
  'Offline & Online Classes',
  'BBA Coaching & Support',
  'BE Academic Coaching',
  'CA Preparation Support',
  'Commerce & Accounts',
  'IP & CS by Praveen Sir',
  'English by Neha Ma’am',
  'Established 2016 in Bikaner',
  '4.8+ Rating on Justdial',
  'Sports, Trips & Activities',
  'Led by Rohit Sir',
];

export default function HighlightsMarquee() {
  return (
    <section className="px-3 sm:px-4 py-4">
      <Reveal className="max-w-[1400px] mx-auto bg-white rounded-[24px] sm:rounded-[32px] p-6 sm:p-9 text-center border border-[#dce3f0] shadow-sm">
        <div className="max-w-2xl mx-auto mb-5">
          <h2 className="text-xl sm:text-2xl font-bold text-[#111318] tracking-tight mb-1">
            Academy of Commerce & Arts — Complete Education Unit
          </h2>
          <p className="text-xs sm:text-sm text-[#4b5565]">
            Trusted by students and parents across Bikaner for interactive teaching, personal guidance, and holistic growth.
          </p>
        </div>

        {/* Navy Blue Primary Ribbon Ticker */}
        <div className="relative overflow-hidden w-full py-3.5 rounded-full bg-[#163a70] text-white [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <div className="flex w-max gap-8 sm:gap-12 animate-marquee hover:[animation-play-state:paused] items-center">
            {[...HIGHLIGHTS, ...HIGHLIGHTS, ...HIGHLIGHTS].map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 select-none whitespace-nowrap"
              >
                <span className="text-white/75 text-xs">★</span>
                <span className="font-semibold text-xs sm:text-sm tracking-wide text-white uppercase">
                  {item}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
