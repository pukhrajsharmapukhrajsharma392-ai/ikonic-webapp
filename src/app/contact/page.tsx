import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import PageShell from '@/components/layout/PageShell';
import { PageBanner } from '@/components/ui/PageBanner';
import Contact from '@/components/Contact';
import ContactQueryClient from '@/components/sections/ContactQueryClient';
import ContactChannels from '@/components/sections/ContactChannels';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact Ikonic Education at House No. 1st E 165, Near PNB Bank, JNV Colony, Bikaner. Call +91 77376 92039, message on WhatsApp, or submit an academic batch enquiry online.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <PageShell>
      <PageBanner
        breadcrumb="Contact"
        eyebrow="JNV COLONY, BIKANER · ADMISSIONS & CAMPUS VISIT"
        titlePrefix="Connect With"
        titleItalic="our campus & faculty."
        description="Parents and students are warmly invited to visit our JNV Colony campus near PNB Bank, call or WhatsApp +91 77376 92039, or send an online enquiry below."
        primaryCta={{ label: 'Explore Services & Courses', href: '/services' }}
        secondaryCta={{ label: 'Student Portal Login', href: '/login' }}
      />
      <Suspense fallback={<Contact />}>
        <ContactQueryClient />
      </Suspense>
      <ContactChannels />
    </PageShell>
  );
}
