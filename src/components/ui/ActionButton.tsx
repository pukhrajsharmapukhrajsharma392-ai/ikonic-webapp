'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { FramerButtonText } from '../motion/LerovaMotion';

interface ButtonLinkProps {
  href: string;
  label: string;
  variant?: 'primary' | 'dark' | 'white' | 'outlineLight' | 'outlineDark';
  external?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonLinkProps['variant']>, string> = {
  primary: 'bg-[#163a70] hover:bg-[#0d2244] text-white shadow-sm',
  dark: 'bg-[#111318] hover:bg-[#163a70] text-white shadow-sm',
  white: 'bg-white hover:bg-[#eaf0fa] text-[#111318] shadow-md',
  outlineLight:
    'bg-[#111318]/75 hover:bg-[#111318] text-white border border-white/30 backdrop-blur-md',
  outlineDark:
    'bg-[#f2f5fb] hover:bg-[#eaf0fa] text-[#111318] border border-[#dce3f0]',
};

/**
 * Reusable pill action button supporting internal Next.js routes and external links
 * with Ikonic's signature slide-up text hover transition.
 */
export function ActionButton({
  href,
  label,
  variant = 'primary',
  external = false,
  className = '',
}: ButtonLinkProps) {
  const classes = `inline-flex items-center justify-center gap-1.5 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-semibold tracking-tight btn-framer whitespace-nowrap group transition-colors ${VARIANT_CLASSES[variant]} ${className}`;

  const inner = (
    <>
      <FramerButtonText>{label}</FramerButtonText>
      <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-90 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </>
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {inner}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  );
}
