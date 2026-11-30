'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { FRAMER_EASE } from './motion/LerovaMotion';
import { LogoRuleTitle } from './BrandMotifs';
import { ActionButton } from './ui/ActionButton';

export default function FinalCTA({
  eyebrow = 'JNV COLONY, BIKANER',
  title = 'Start Learning With Clarity and Confidence.',
  description = 'Whether you are in 11th & 12th (Arts & Commerce), preparing for BBA, BE, CA, or strengthening IP, CS, Accounts, and English, join our offline or online classes today.',
  primaryCta = { label: 'Visit or Contact Us', href: '/contact' },
  secondaryCta = { label: 'Explore Courses', href: '/services' },
}) {
  return (
    <section className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto">
        <div className="relative rounded-[28px] sm:rounded-[36px] overflow-hidden bg-gradient-to-br from-[#091834] via-[#0d2244] to-[#163a70] p-8 sm:p-14 lg:p-20 text-center flex flex-col items-center justify-center shadow-xl shadow-[#0d2244]/20 min-h-[400px]">
          {/* Animated Concentric Orbital Rings with Logo-inspired Stars */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-35">
            <div className="w-[300px] h-[300px] sm:w-[500px] sm:h-[500px] rounded-full border border-white/80 animate-spin-slow flex items-start justify-center">
              <span className="text-white text-xs -mt-2">★</span>
            </div>
            <div className="absolute w-[450px] h-[450px] sm:w-[750px] sm:h-[750px] rounded-full border border-dashed border-white/75 animate-spin-reverse-slow flex items-end justify-center">
              <span className="text-white text-xs -mb-2">★</span>
            </div>
            <div className="absolute w-[600px] h-[600px] sm:w-[1000px] sm:h-[1000px] rounded-full border border-white/45 animate-spin-slow" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: FRAMER_EASE }}
            className="relative z-10 max-w-2xl bg-white rounded-[26px] p-8 sm:p-12 shadow-2xl border border-white/60 flex flex-col items-center"
          >
            <div className="mb-4">
              <LogoRuleTitle subtitle={eyebrow} />
            </div>

            <h2 className="text-3xl sm:text-5xl font-sans font-bold text-[#111318] tracking-tight mb-4">
              {title}
            </h2>

            <p className="text-sm sm:text-base text-[#4b5565] max-w-lg mb-8 leading-relaxed">
              {description}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <ActionButton
                href={primaryCta.href}
                label={primaryCta.label}
                variant="primary"
              />
              {secondaryCta && (
                <ActionButton
                  href={secondaryCta.href}
                  label={secondaryCta.label}
                  variant="outlineDark"
                />
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
