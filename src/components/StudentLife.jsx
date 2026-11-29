'use client';

import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Trophy, Map, Users, CheckCircle2, Star } from 'lucide-react';
import { STUDENT_LIFE_PILLS } from '../data/content';
import { Reveal, StaggerGrid, StaggerItem } from './motion/LerovaMotion';
import { LogoCrescentWatermark, LogoRuleTitle } from './BrandMotifs';

export default function StudentLife() {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const watermarkY = useTransform(scrollYProgress, [0, 1], [-28, 36]);
  const watermarkScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.95, 1.03, 0.98]);

  return (
    <section ref={sectionRef} className="px-3 sm:px-4 py-10 overflow-hidden">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[40px] p-6 sm:p-14 border border-[#dce3f0] relative overflow-hidden">
        <LogoCrescentWatermark
          light={false}
          className="hidden md:block absolute right-6 top-6 w-56 h-56 opacity-75 pointer-events-none"
        />

        <Reveal className="mb-4 flex items-center justify-between flex-wrap gap-3 relative z-10">
          <LogoRuleTitle subtitle="BEYOND THE CLASSROOM" />
          <span className="text-xs font-semibold text-[#163a70]">
            Academics · Sports · Educational Trips
          </span>
        </Reveal>

        {/* Scroll-Parallax Oversized Navy-Tinted Editorial Serif Watermark */}
        <motion.div
          style={{ y: watermarkY, scale: watermarkScale }}
          className="relative text-center my-4 select-none pointer-events-none"
        >
          <span className="font-serif italic text-6xl sm:text-9xl md:text-[160px] lg:text-[210px] font-bold text-[#163a70]/[0.08] tracking-tight leading-none block">
            ikonic
          </span>
        </motion.div>

        {/* Overlapping Bento Cards in Navy Blue, Black, and White */}
        <StaggerGrid className="relative -mt-14 sm:-mt-24 md:-mt-36 z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center" stagger={0.1}>
          {/* Left Card */}
          <StaggerItem className="md:col-span-4 bg-[#f2f5fb] rounded-[24px] p-6 border border-[#dce3f0] shadow-lg shadow-[#0d2244]/10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-semibold text-[#163a70] bg-white px-2.5 py-1 rounded-md border border-[#dce3f0]">
                {'{ activities }'}
              </span>
              <div className="w-8 h-8 rounded-full bg-[#163a70] flex items-center justify-center text-white">
                <Map className="w-4 h-4" />
              </div>
            </div>

            <h3 className="text-lg font-bold text-[#111318] mb-2">
              Educational Trips & Exposure
            </h3>
            <p className="text-xs sm:text-sm text-[#4b5565] leading-relaxed mb-4">
              Students step outside routine textbooks with organized trips and group activities that spark curiosity, friendship, and practical awareness.
            </p>

            <div className="bg-white rounded-xl p-3 border border-[#dce3f0] flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#111318] flex items-center justify-center text-white">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#111318]">Sports Events</p>
                <p className="text-[11px] text-[#4b5565]">Teamwork and active balance</p>
              </div>
            </div>
          </StaggerItem>

          {/* Center Branded Student Photo Card */}
          <StaggerItem className="md:col-span-5 relative flex justify-center">
            <div className="relative rounded-[28px] overflow-hidden shadow-2xl border-4 border-[#163a70] aspect-[4/5] w-full max-w-[350px] bg-[#0d2244] group">
              <img
                src="/images/hero-student.jpg"
                alt="Ikonic Education student wearing a black Ikonic Education t-shirt sketching creative ideas"
                className="w-full h-full object-cover object-top portrait-zoom"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#091834]/85 via-transparent to-transparent" />

              <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md rounded-2xl p-3.5 shadow-lg border border-white/50 flex items-center gap-3 animate-float-gentle">
                <div className="w-9 h-9 rounded-full bg-[#163a70] text-white flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#111318]">A Positive Attitude Toward Studies</p>
                  <p className="text-[11px] text-[#4b5565]">Interactive coaching & personal encouragement</p>
                </div>
              </div>
            </div>
          </StaggerItem>

          {/* Right Card: Primary Navy Blue Trust Card */}
          <StaggerItem className="md:col-span-3 bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white rounded-[24px] p-6 border border-[#163a70] shadow-lg shadow-[#0d2244]/15 flex flex-col justify-between">
            <div className="bg-white rounded-2xl p-6 mb-4 flex flex-col items-center justify-center text-center">
              <motion.div
                whileHover={{ rotate: 12, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                className="w-12 h-12 rounded-2xl bg-[#163a70] border-2 border-[#111318] flex items-center justify-center mb-3 shadow-sm"
              >
                <Star className="w-6 h-6 fill-white text-white" />
              </motion.div>
              <p className="text-xl font-bold text-[#111318] tracking-tight">4.8+</p>
              <p className="text-[11px] font-semibold text-[#163a70] uppercase tracking-wider">Justdial Rating</p>
            </div>

            <div>
              <h4 className="text-base font-bold text-white mb-1">Trusted in Bikaner</h4>
              <p className="text-xs text-white/85 leading-relaxed">
                Highly rated by students and parents for caring faculty, clear concepts, and consistent academic guidance.
              </p>
            </div>
          </StaggerItem>
        </StaggerGrid>

        {/* Capability Pills */}
        <StaggerGrid className="mt-12 pt-8 border-t border-[#dce3f0] flex flex-wrap items-center justify-center gap-3" stagger={0.06}>
          {STUDENT_LIFE_PILLS.map((pill, idx) => (
            <StaggerItem
              key={idx}
              hoverLift={false}
              className="px-4 py-2 rounded-full bg-[#f2f5fb] border border-[#dce3f0] text-xs font-semibold text-[#111318] flex items-center gap-2 hover:bg-[#163a70] hover:text-white group transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#163a70] group-hover:text-white transition-colors" />
              <span>{pill}</span>
            </StaggerItem>
          ))}
        </StaggerGrid>

        <Reveal delay={0.1} className="text-center max-w-2xl mx-auto mt-8">
          <h3 className="text-2xl sm:text-3xl font-sans font-bold text-[#111318] mb-2 tracking-tight">
            Stronger Concepts. Better Attitude. Steady Grades.
          </h3>
          <p className="text-sm sm:text-base text-[#4b5565] leading-relaxed">
            When students feel supported both inside the classroom and through activities outside it, learning becomes something they genuinely look forward to.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
