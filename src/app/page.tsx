import type { Metadata } from 'next';
import PageShell from '@/components/layout/PageShell';
import Hero from '@/components/Hero';
import HighlightsMarquee from '@/components/HighlightsMarquee';
import HomeOverview from '@/components/sections/HomeOverview';
import WhyChooseUs from '@/components/WhyChooseUs';
import FinalCTA from '@/components/FinalCTA';

export const metadata: Metadata = {
  title: 'Ikonic Education — Coaching & Academic Institute in Bikaner',
  description:
    'Trusted tutorial and academic coaching institute in JNV Colony, Bikaner (Est. 2016) offering 11th & 12th (Arts & Commerce), BBA, BE, CA, Commerce, Accounts, English, and IP & CS classes offline and online.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <PageShell>
      <Hero />
      <HighlightsMarquee />
      <HomeOverview />
      <WhyChooseUs />
      <FinalCTA />
    </PageShell>
  );
}
