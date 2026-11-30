'use client';

import React from 'react';
import { Reveal } from '../motion/LerovaMotion';
import { LogoRuleTitle } from '../BrandMotifs';
import { ActionButton } from './ActionButton';

interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  highlight?: string;
  description?: string;
  cta?: { label: string; href: string };
}

/**
 * Shared 12-column editorial section intro aligning typography and CTA placement
 * across all four public pages.
 */
export function SectionHeader({
  eyebrow,
  title,
  highlight,
  description,
  cta,
}: SectionHeaderProps) {
  return (
    <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start pb-10 border-b border-[#dce3f0]">
      <div className="lg:col-span-3">
        <LogoRuleTitle subtitle={eyebrow} />
      </div>

      <div className="lg:col-span-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-3xl">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-sans font-bold text-[#111318] leading-snug tracking-tight">
            {title}{' '}
            {highlight && (
              <span className="text-[#163a70] font-normal">{highlight}</span>
            )}
          </h2>
          {description && (
            <p className="text-sm sm:text-base text-[#4b5565] leading-relaxed mt-3">
              {description}
            </p>
          )}
        </div>

        {cta && (
          <ActionButton
            href={cta.href}
            label={cta.label}
            variant="dark"
            className="shrink-0 self-start md:self-end"
          />
        )}
      </div>
    </Reveal>
  );
}
