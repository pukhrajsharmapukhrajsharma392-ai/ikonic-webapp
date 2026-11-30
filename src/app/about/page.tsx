import type { Metadata } from 'next';
import PageShell from '@/components/layout/PageShell';
import { PageBanner } from '@/components/ui/PageBanner';
import AboutInstitute from '@/components/AboutInstitute';
import AboutDetails from '@/components/sections/AboutDetails';
import Teachers from '@/components/Teachers';
import StudentLife from '@/components/StudentLife';
import FinalCTA from '@/components/FinalCTA';
import { INSTITUTE_STATS } from '@/data/content';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn about Ikonic Education in JNV Colony, Bikaner (Est. 2016), led by Owner & Director Rohit Sir alongside Praveen Sir (IP & CS), Neha Ma’am (English), Tejan Sir, and Ayush Sir.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <PageShell>
      <PageBanner
        breadcrumb="About"
        eyebrow="ABOUT IKONIC EDUCATION · EST. 2016"
        titlePrefix="Built on Concept Clarity,"
        titleItalic="guided by dedicated mentorship."
        description="Founded in 2016 in JNV Colony, Bikaner and led by Rohit Sir, Ikonic Education helps students strengthen academic fundamentals, build a positive attitude toward studies, and grow beyond the classroom."
        primaryCta={{ label: 'Explore Services & Courses', href: '/services' }}
        secondaryCta={{ label: 'Visit Our Campus', href: '/contact' }}
        highlights={INSTITUTE_STATS}
      />
      <AboutInstitute />
      <AboutDetails />
      <Teachers />
      <StudentLife />
      <FinalCTA
        eyebrow="MEET OUR FACULTY IN BIKANER"
        title="Experience Interactive Learning With Rohit Sir & Team."
        description="Visit our JNV Colony academy in person or connect directly to discuss batch schedules and academic guidance for school and college programs."
        primaryCta={{ label: 'Visit or Contact Us', href: '/contact' }}
        secondaryCta={{ label: 'Browse All Courses', href: '/services' }}
      />
    </PageShell>
  );
}
