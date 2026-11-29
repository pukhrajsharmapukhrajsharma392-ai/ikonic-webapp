'use client';

import React from 'react';

/**
 * Logo-inspired architectural motif echoing the official Ikonic Education crest:
 * sweeping double crescent arcs paired with ascending 5-point stars.
 */
export function LogoCrescentWatermark({
  className = '',
  light = true,
}: {
  className?: string;
  light?: boolean;
}) {
  const stroke = light ? 'rgba(255,255,255,0.16)' : 'rgba(22,58,112,0.12)';
  const starFill = light ? 'rgba(255,255,255,0.22)' : 'rgba(22,58,112,0.16)';

  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M58 24C126 14 188 60 194 122C200 176 154 210 92 204"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M72 42C122 36 168 72 172 122C176 164 138 192 88 188"
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {[
        { cx: 146, cy: 52, r: 6.5 },
        { cx: 162, cy: 76, r: 5.5 },
        { cx: 168, cy: 103, r: 5 },
        { cx: 164, cy: 130, r: 4.5 },
        { cx: 150, cy: 154, r: 4 },
        { cx: 129, cy: 172, r: 3.5 },
      ].map((s, idx) => (
        <circle key={idx} cx={s.cx} cy={s.cy} r={s.r} fill={starFill} />
      ))}
    </svg>
  );
}

/**
 * Signature double-line typographic rule inspired by the official Ikonic Education logo lockup.
 */
export function LogoRuleTitle({
  subtitle = 'ACADEMY OF COMMERCE & ARTS · COMPLETE EDUCATION UNIT',
  dark = false,
}: {
  subtitle?: string;
  dark?: boolean;
}) {
  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div className={`w-full h-[1.5px] ${dark ? 'bg-white/25' : 'bg-[#163a70]/25'}`} />
      <span
        className={`text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase ${
          dark ? 'text-white/85' : 'text-[#163a70]'
        }`}
      >
        {subtitle}
      </span>
      <div className={`w-3/4 h-[1.5px] ${dark ? 'bg-white/25' : 'bg-[#111318]/25'}`} />
    </div>
  );
}
