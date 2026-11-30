'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { FRAMER_EASE } from '../motion/LerovaMotion';
import { LogoCrescentWatermark, LogoRuleTitle } from '../BrandMotifs';
import { ActionButton } from './ActionButton';

interface PageBannerProps {
  breadcrumb: string;
  eyebrow: string;
  titlePrefix: string;
  titleItalic: string;
  description: string;
  primaryCta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  highlights?: Array<{ label: string; value: string }>;
}

/**
 * Shared subpage hero stage used by About, Services, and Contact routes
 * to preserve visual continuity with the main Ikonic Education brand card.
 */
export function PageBanner({
  breadcrumb,
  eyebrow,
  titlePrefix,
  titleItalic,
  description,
  primaryCta,
  secondaryCta,
  highlights,
}: PageBannerProps) {
  return (
    <section className="pt-[66px] sm:pt-[76px] px-2.5 sm:px-4 pb-4 bg-white">
      <div className="max-w-[1400px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: FRAMER_EASE }}
          className="relative rounded-[24px] sm:rounded-[32px] overflow-hidden bg-gradient-to-br from-[#091834] via-[#0d2244] to-[#163a70] text-white shadow-xl shadow-[#0d2244]/15 border border-[#163a70]/30 p-7 sm:p-12 lg:p-16"
        >
          <LogoCrescentWatermark
            light
            className="hidden md:block absolute -right-10 -top-10 w-72 h-72 opacity-40 pointer-events-none"
          />

          <div className="relative z-10 max-w-4xl">
            <nav
              aria-label="Breadcrumb"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 mb-5"
            >
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-white/50" />
              <span className="text-white font-semibold">{breadcrumb}</span>
            </nav>

            <div className="mb-4">
              <LogoRuleTitle dark subtitle={eyebrow} />
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[56px] font-sans font-medium tracking-[-0.03em] text-white leading-[1.06] mb-4">
              {titlePrefix}{' '}
              <span className="font-serif italic font-normal text-white">
                {titleItalic}
              </span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-white/85 max-w-2xl leading-relaxed mb-7">
              {description}
            </p>

            {(primaryCta || secondaryCta) && (
              <div className="flex flex-wrap items-center gap-3">
                {primaryCta && (
                  <ActionButton
                    href={primaryCta.href}
                    label={primaryCta.label}
                    variant="white"
                  />
                )}
                {secondaryCta && (
                  <ActionButton
                    href={secondaryCta.href}
                    label={secondaryCta.label}
                    variant="outlineLight"
                  />
                )}
              </div>
            )}
          </div>

          {highlights && highlights.length > 0 && (
            <div className="relative z-10 mt-9 pt-7 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {highlights.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 px-4 py-3.5"
                >
                  <p className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                    {item.value}
                  </p>
                  <p className="text-xs text-white/75 mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
