'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, MessageCircle, MapPin, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { INSTITUTE_INFO } from '../../data/content';
import { StaggerGrid, StaggerItem } from '../motion/LerovaMotion';
import { SectionHeader } from '../ui/SectionHeader';

const CHANNELS = [
  {
    title: 'Direct Phone Support',
    detail: INSTITUTE_INFO.contact.phone,
    caption: 'Call directly for batch schedules, fee structure, and classroom timings.',
    cta: 'Call Campus',
    href: INSTITUTE_INFO.contact.phoneHref,
    external: false,
    icon: Phone,
  },
  {
    title: 'WhatsApp Counselling',
    detail: 'Quick Parent & Student Chat',
    caption: 'Message the institute on WhatsApp for quick admissions & subject guidance.',
    cta: 'Open WhatsApp',
    href: INSTITUTE_INFO.contact.whatsappHref,
    external: true,
    icon: MessageCircle,
  },
  {
    title: 'JNV Colony Campus',
    detail: 'Near PNB Bank, 1st E 165',
    caption: 'Bikaner - 334001, Rajasthan. Visit in person to meet Rohit Sir and faculty.',
    cta: 'Open Google Maps',
    href: INSTITUTE_INFO.contact.mapsUrl,
    external: true,
    icon: MapPin,
  },
  {
    title: 'Online Student Portal',
    detail: 'Protected Video Lessons',
    caption: 'Enrolled students can sign in anytime to watch structured module classes.',
    cta: 'Open Portal',
    href: '/login',
    external: false,
    isInternalRoute: true,
    icon: ShieldCheck,
  },
];

/**
 * Verified quick-connect directory cards displayed exclusively on /contact.
 */
export default function ContactChannels() {
  return (
    <section className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        <SectionHeader
          eyebrow="DIRECT CHANNELS"
          title="Connect With Us Directly."
          highlight="Choose phone, WhatsApp, campus visit, or online student access."
        />

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-10" stagger={0.07}>
          {CHANNELS.map((ch) => {
            const Icon = ch.icon;
            return (
              <StaggerItem
                key={ch.title}
                className="rounded-[22px] bg-[#f2f5fb] hover:bg-white border border-[#dce3f0] p-6 flex flex-col justify-between transition-colors hover:shadow-lg hover:shadow-[#0d2244]/10 group"
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-[#163a70] text-white flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#111318] mb-1">{ch.title}</h3>
                  <p className="text-sm font-semibold text-[#163a70] mb-2">{ch.detail}</p>
                  <p className="text-xs text-[#4b5565] leading-relaxed mb-5">{ch.caption}</p>
                </div>

                {ch.isInternalRoute ? (
                  <Link
                    href={ch.href}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#111318] group-hover:text-[#163a70]"
                  >
                    <span>{ch.cta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <a
                    href={ch.href}
                    target={ch.external ? '_blank' : undefined}
                    rel={ch.external ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#111318] group-hover:text-[#163a70]"
                  >
                    <span>{ch.cta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>
    </section>
  );
}
