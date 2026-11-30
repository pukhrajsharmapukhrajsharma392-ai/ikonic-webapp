import type { Metadata } from 'next';
import PageShell from '@/components/layout/PageShell';
import { PageBanner } from '@/components/ui/PageBanner';
import ServicesDetails from '@/components/sections/ServicesDetails';
import Courses from '@/components/Courses';
import FAQ from '@/components/FAQ';
import FinalCTA from '@/components/FinalCTA';

export const metadata: Metadata = {
  title: 'Services & Courses',
  description:
    'Explore Ikonic Education’s 9 academic coaching tracks: 11th & 12th Commerce & Arts, BBA, BE, CA preparation, Commerce, Accounts, English, and IP & CS via offline classrooms and protected online video classes.',
  alternates: { canonical: '/services' },
};

export default function ServicesPage() {
  return (
    <PageShell>
      <PageBanner
        breadcrumb="Services"
        eyebrow="ACADEMIC SERVICES · OFFLINE & ONLINE"
        titlePrefix="Structured Coaching Across"
        titleItalic="school, college & video portal."
        description="Explore all 9 academic programs offered in offline Bikaner classrooms and through our authenticated student portal, backed by personal guidance and clear concepts."
        primaryCta={{ label: 'Enquire for Admissions', href: '/contact' }}
        secondaryCta={{ label: 'Open Student Portal', href: '/login' }}
      />
      <ServicesDetails />
      <Courses />
      <FAQ />
      <FinalCTA
        eyebrow="ADMISSIONS & BATCH TIMINGS"
        title="Need Guidance Choosing the Right Course?"
        description="Tell us your class or university track and preferred mode (offline in JNV Colony or online classes), and our faculty team will guide you clearly."
        primaryCta={{ label: 'Submit Course Enquiry', href: '/contact' }}
        secondaryCta={{ label: 'Open Student Portal', href: '/login' }}
      />
    </PageShell>
  );
}
