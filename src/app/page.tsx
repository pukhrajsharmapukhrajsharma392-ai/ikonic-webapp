import Header from '@/components/Header';
import Hero from '@/components/Hero';
import HighlightsMarquee from '@/components/HighlightsMarquee';
import AboutInstitute from '@/components/AboutInstitute';
import Courses from '@/components/Courses';
import WhyChooseUs from '@/components/WhyChooseUs';
import StudentLife from '@/components/StudentLife';
import Teachers from '@/components/Teachers';
import FAQ from '@/components/FAQ';
import Contact from '@/components/Contact';
import FinalCTA from '@/components/FinalCTA';
import Footer from '@/components/Footer';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] text-[#111318] selection:bg-[#163a70] selection:text-white">
      <Header />
      <main>
        <Hero />
        <HighlightsMarquee />
        <AboutInstitute />
        <Courses />
        <WhyChooseUs />
        <StudentLife />
        <Teachers />
        <FAQ />
        <Contact />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
