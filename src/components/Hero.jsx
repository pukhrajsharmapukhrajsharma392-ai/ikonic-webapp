'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus } from 'lucide-react';
import { HERO_PILLARS, INSTITUTE_INFO } from '../data/content';
import { FRAMER_EASE, FramerButtonText } from './motion/LerovaMotion';
import { LogoCrescentWatermark, LogoRuleTitle } from './BrandMotifs';

export default function Hero() {
  const [activePillar, setActivePillar] = useState('01');

  return (
    <section id="home" className="pt-[66px] sm:pt-[76px] px-2.5 sm:px-4 pb-6 bg-white">
      <div className="max-w-[1400px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.75, ease: FRAMER_EASE }}
          className="relative rounded-[24px] sm:rounded-[32px] overflow-hidden bg-[#0d2244] text-white shadow-xl shadow-[#0d2244]/15 border border-[#163a70]/30"
        >
          {/* Mobile Full-Width Real Campus Photo Header */}
          <div className="sm:hidden relative w-full aspect-[16/10] overflow-hidden">
            <motion.img
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.2, ease: FRAMER_EASE }}
              src={INSTITUTE_INFO.heroCampusImage}
              alt="Ikonic Education Academy of Commerce & Arts building in Bikaner"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0d2244] to-transparent" />
          </div>

          {/* Upper Photographic Stage */}
          <div className="relative sm:min-h-[480px] md:min-h-[540px] lg:min-h-[650px] flex flex-col justify-center pt-6 sm:pt-14 pb-8 sm:pb-12 px-6 sm:px-10 md:px-12 lg:px-16">
            {/* Full-Bleed Building Photograph with Primary Navy Blue Gradient Scrim */}
            <div className="hidden sm:block absolute inset-0 overflow-hidden">
              <motion.img
                initial={{ scale: 1.08, opacity: 0.85 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1.25, ease: FRAMER_EASE }}
                src={INSTITUTE_INFO.heroCampusImage}
                alt="Ikonic Education Academy of Commerce & Arts campus building in Bikaner"
                className="w-full h-full object-cover object-[center_14%]"
              />
              {/* Primary Navy Blue Scrim keeps left copy razor-sharp while highlighting building signage */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#091834]/95 via-[#0d2244]/72 via-44% to-transparent" />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0d2244] via-[#0d2244]/55 to-transparent" />
            </div>

            {/* Subtle Logo-Inspired Crescent & Stars Watermark on Top-Left Navy Stage */}
            <LogoCrescentWatermark
              light
              className="hidden md:block absolute -left-8 top-6 w-56 h-56 opacity-45 pointer-events-none z-10"
            />

            {/* Left Editorial Typography & Buttons */}
            <div className="relative z-20 max-w-xl sm:max-w-[52%] md:max-w-[50%] lg:max-w-[47%]">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: FRAMER_EASE }}
                className="mb-4"
              >
                <LogoRuleTitle
                  dark
                  subtitle="ACADEMY OF COMMERCE & ARTS · EST. 2016"
                />
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.16, ease: FRAMER_EASE }}
                className="text-[36px] min-[480px]:text-[42px] sm:text-[34px] md:text-[42px] lg:text-[54px] xl:text-[64px] font-sans font-medium tracking-[-0.03em] text-white leading-[1.04] mb-5 sm:mb-6 drop-shadow-sm"
              >
                Build skills. <br />
                <span className="font-serif italic font-normal text-white">
                  unlock your potential.
                </span>
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.26, ease: FRAMER_EASE }}
                className="flex flex-wrap items-center gap-3 mb-5 sm:mb-7"
              >
                <Link
                  href="/services"
                  className="px-6 py-3 rounded-full bg-white text-[#111318] hover:bg-[#eaf0fa] font-semibold text-xs sm:text-sm tracking-tight btn-framer shadow-md whitespace-nowrap group"
                >
                  <FramerButtonText>Explore Services</FramerButtonText>
                </Link>

                <Link
                  href="/contact"
                  className="px-6 py-3 rounded-full bg-[#111318]/80 hover:bg-[#111318] text-white backdrop-blur-md border border-white/30 font-semibold text-xs sm:text-sm tracking-tight transition-all duration-200 whitespace-nowrap group"
                >
                  <FramerButtonText>Visit Campus</FramerButtonText>
                </Link>
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.34, ease: FRAMER_EASE }}
                className="text-sm sm:text-[15px] text-white/90 max-w-md font-normal leading-relaxed"
              >
                Learn with clarity, build lasting confidence, and grow your academic potential with{' '}
                <strong className="font-semibold text-white">Ikonic Education</strong> in Bikaner. Classroom & online coaching for 11th & 12th (Arts & Commerce), BBA, BE, CA, IP & CS, Accounts, and English.
              </motion.p>
            </div>
          </div>

          {/* Bottom Interactive 01–04 Pillar Strip on Primary Navy Base */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4, ease: FRAMER_EASE }}
            className="relative z-20 bg-[#0d2244] px-4 sm:px-6 pb-4 sm:pb-6 pt-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              {HERO_PILLARS.map((pillar) => {
                const isActive = activePillar === pillar.id;
                return (
                  <motion.button
                    layout
                    key={pillar.id}
                    onClick={() => setActivePillar(pillar.id)}
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                    className={`text-left p-4 rounded-2xl transition-colors duration-300 ${
                      isActive
                        ? 'bg-white text-[#111318] shadow-xl shadow-black/20 border-l-4 border-[#163a70]'
                        : 'bg-[#163a70]/55 hover:bg-[#163a70]/80 text-white backdrop-blur-md border border-white/15'
                    }`}
                  >
                    <motion.div layout="position" className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            isActive ? 'bg-[#111318] text-white' : 'bg-white/20 text-white'
                          }`}
                        >
                          {pillar.number}
                        </span>
                        {pillar.stat && (
                          <span className={`text-xs font-bold ${isActive ? 'text-[#163a70]' : 'text-white/95'}`}>
                            {pillar.stat}
                          </span>
                        )}
                      </div>
                      <motion.div
                        animate={{ rotate: isActive ? 45 : 0 }}
                        transition={{ duration: 0.25, ease: FRAMER_EASE }}
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-colors ${
                          isActive ? 'bg-[#eaf0fa] text-[#163a70]' : 'bg-white/15 text-white'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </motion.div>
                    </motion.div>

                    <motion.h3
                      layout="position"
                      className={`font-bold text-sm leading-tight mb-1 ${isActive ? 'text-[#111318]' : 'text-white'}`}
                    >
                      {pillar.title}
                    </motion.h3>

                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3, ease: FRAMER_EASE }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2 pt-2 border-t border-[#dce3f0]">
                            <p className="text-xs text-[#4b5565] leading-relaxed">
                              {pillar.subtitle}
                            </p>
                            {pillar.badge && (
                              <span className="inline-block mt-2.5 text-[11px] font-semibold text-white bg-[#163a70] px-2.5 py-0.5 rounded-full">
                                {pillar.badge}
                              </span>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
