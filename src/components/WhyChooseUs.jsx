'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Star } from 'lucide-react';
import { WHY_CHOOSE_US } from '../data/content';
import { Reveal, StaggerGrid, StaggerItem, FRAMER_EASE } from './motion/LerovaMotion';
import { LogoRuleTitle } from './BrandMotifs';

export default function WhyChooseUs() {
  return (
    <section id="why-choose-us" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        {/* Section Header */}
        <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start pb-10 border-b border-[#dce3f0]">
          <div className="lg:col-span-3">
            <LogoRuleTitle subtitle="WHY CHOOSE US" />
          </div>

          <div className="lg:col-span-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-sans font-bold text-[#111318] leading-snug max-w-2xl tracking-tight">
              Supportive Teaching That Inspires Confidence.{' '}
              <span className="text-[#163a70] font-normal">
                Trusted by students and parents in Bikaner for dedicated faculty, personal guidance, and an encouraging environment.
              </span>
            </h2>

            {/* Primary Navy Blue Justdial Rating Card */}
            <motion.div
              whileHover={{ scale: 1.03 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              className="inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#163a70] text-white shrink-0 self-start md:self-end shadow-md shadow-[#163a70]/20"
            >
              <div className="w-9 h-9 rounded-xl bg-white text-[#163a70] flex items-center justify-center shrink-0">
                <Star className="w-4 h-4 fill-[#163a70]" />
              </div>
              <div>
                <p className="text-sm font-bold text-white leading-tight">4.8+ Rating on Justdial</p>
                <p className="text-[11px] text-white/80">Highly rated by students & parents</p>
              </div>
            </motion.div>
          </div>
        </Reveal>

        {/* 4 Logo-Harmonized Feature Cards (Strict Navy Blue, Black, and White) */}
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-10" stagger={0.09}>
          {WHY_CHOOSE_US.map((item, index) => (
            <StaggerItem
              key={index}
              className="bg-[#f2f5fb] hover:bg-white rounded-[22px] p-6 border border-[#dce3f0] transition-colors duration-300 flex flex-col justify-between group hover:shadow-lg hover:shadow-[#0d2244]/10"
            >
              <div>
                {/* Card Top Row */}
                <div className="flex items-center justify-between mb-6">
                  <span className="text-xs font-mono font-semibold text-[#163a70] bg-white px-2.5 py-1 rounded-md border border-[#dce3f0]">
                    {item.tag}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#111318] shadow-sm border border-[#dce3f0] group-hover:bg-[#163a70] group-hover:text-white transition-all duration-300">
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>

                {/* Geometric Vector Art strictly in Navy Blue, Black, and White */}
                <div className="bg-white rounded-[18px] p-6 mb-6 flex items-center justify-center aspect-square border border-[#dce3f0] shadow-sm overflow-hidden">
                  {item.type === 'chat' && (
                    <div className="relative w-full h-full flex flex-col items-center justify-center">
                      <motion.div
                        initial={{ x: -10, opacity: 0 }}
                        whileInView={{ x: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, ease: FRAMER_EASE }}
                        className="w-24 h-16 rounded-2xl bg-[#163a70] border-2 border-[#111318] p-2.5 flex items-center gap-2 relative shadow-md transition-transform duration-500 group-hover:-translate-y-1"
                      >
                        <div className="w-3 h-3 rounded-full bg-white" />
                        <div className="w-12 h-2 rounded-full bg-white/40" />
                      </motion.div>
                      <motion.div
                        initial={{ x: 10, opacity: 0 }}
                        whileInView={{ x: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, delay: 0.15, ease: FRAMER_EASE }}
                        className="w-20 h-12 rounded-xl bg-white border-2 border-[#111318] -mt-2 ml-10 p-2 flex items-center justify-center shadow-lg transition-transform duration-500 group-hover:translate-y-1"
                      >
                        <div className="w-10 h-2 rounded-full bg-[#111318]" />
                      </motion.div>
                    </div>
                  )}

                  {item.type === 'calendar' && (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <div className="w-24 h-24 rounded-2xl bg-[#eaf0fa] border-2 border-[#111318] p-3 flex flex-col justify-between shadow-md transition-transform duration-500 group-hover:rotate-3 group-hover:scale-105">
                        <div className="flex justify-between items-center border-b-2 border-[#111318] pb-1">
                          <div className="w-2 h-2 rounded-full bg-[#163a70]" />
                          <div className="w-8 h-2 rounded-full bg-[#163a70]/40" />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          <div className="w-3 h-3 rounded-md bg-[#111318]" />
                          <div className="w-3 h-3 rounded-md bg-white border border-[#111318]" />
                          <div className="w-3 h-3 rounded-md bg-[#163a70] animate-pulse" />
                          <div className="w-3 h-3 rounded-md bg-white border border-[#111318]" />
                          <div className="w-3 h-3 rounded-md bg-[#163a70]" />
                          <div className="w-3 h-3 rounded-md bg-white border border-[#111318]" />
                        </div>
                      </div>
                    </div>
                  )}

                  {item.type === 'shapes' && (
                    <div className="relative w-full h-full flex items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-xl bg-[#eaf0fa] border-2 border-[#163a70] shadow-md transform -rotate-6 transition-transform duration-500 group-hover:-rotate-12 group-hover:-translate-y-1" />
                      <div className="w-12 h-12 rounded-full bg-[#163a70] border-2 border-[#111318] shadow-md transform translate-y-3 transition-transform duration-500 group-hover:translate-y-1" />
                      <div className="w-10 h-10 bg-[#111318] border-2 border-[#111318] rotate-45 shadow-md -ml-3 transition-transform duration-500 group-hover:rotate-90" />
                    </div>
                  )}

                  {item.type === 'chart' && (
                    <div className="relative w-full h-full flex items-end justify-center gap-2.5 pb-2">
                      <motion.div
                        initial={{ scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: 0.1, ease: FRAMER_EASE }}
                        className="w-5 h-10 origin-bottom rounded-t-lg bg-[#eaf0fa] border-2 border-[#111318]"
                      />
                      <motion.div
                        initial={{ scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: 0.2, ease: FRAMER_EASE }}
                        className="w-5 h-16 origin-bottom rounded-t-lg bg-[#111318] border-2 border-[#111318]"
                      />
                      <motion.div
                        initial={{ scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: 0.3, ease: FRAMER_EASE }}
                        className="w-5 h-22 origin-bottom rounded-t-lg bg-[#163a70] border-2 border-[#111318] transition-transform duration-300 group-hover:scale-y-110"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold text-[#111318] mb-2 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4b5565] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>
    </section>
  );
}
