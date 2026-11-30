'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, BookOpen, PlayCircle } from 'lucide-react';
import { COURSES, INSTITUTE_INFO } from '../data/content';
import { Reveal, FRAMER_EASE, FramerButtonText } from './motion/LerovaMotion';

const CATEGORIES = [
  'All Courses & Subjects',
  '11th & 12th School',
  'Higher Education',
  'Core Subjects',
  'Language',
];

export default function Courses() {
  const [selectedCategory, setSelectedCategory] = useState('All Courses & Subjects');

  const filteredCourses =
    selectedCategory === 'All Courses & Subjects'
      ? COURSES
      : COURSES.filter((c) => c.category === selectedCategory);

  return (
    <section id="courses" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        <Reveal className="text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#163a70] text-white text-xs font-bold tracking-wider uppercase mb-3">
            <span>★</span>
            <span>COURSES AND SUBJECTS</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-sans font-bold text-[#111318] tracking-tight mb-4">
            Academic Coaching & Higher Education Support
          </h2>

          <p className="text-base sm:text-lg text-[#4b5565]">
            Focused teaching and regular academic support for school boards, college programs, and core subjects, built around personal attention and concept clarity.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="flex justify-center mb-8">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#f2f5fb] border border-[#dce3f0] text-xs text-[#4b5565]">
            <BookOpen className="w-3.5 h-3.5 text-[#163a70]" />
            <span className="font-semibold text-[#111318]">Mode of Classes:</span>
            <span>{INSTITUTE_INFO.contact.mode}</span>
          </div>
        </Reveal>

        {/* Primary Navy Blue Shared-Layout Filter Pills */}
        <div className="flex items-center justify-center gap-2 flex-wrap mb-10">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-4 py-2 rounded-full text-xs font-semibold tracking-tight transition-colors duration-200 ${
                  active ? 'text-white' : 'bg-[#f2f5fb] text-[#4b5565] hover:text-[#111318] border border-[#dce3f0]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="courseCategoryPill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 bg-[#163a70] rounded-full shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Navy Blue Course Card Grid */}
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredCourses.map((course, idx) => (
              <motion.div
                layout
                key={course.id}
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.04,
                  ease: FRAMER_EASE,
                }}
                whileHover={{ y: -6, transition: { duration: 0.28, ease: FRAMER_EASE } }}
                className="group relative rounded-[24px] overflow-hidden bg-[#0d2244] text-white border border-[#163a70]/40 flex flex-col justify-between hover:shadow-2xl hover:shadow-[#0d2244]/25 transition-shadow duration-300 min-h-[410px]"
              >
                <div className="absolute inset-0">
                  <img
                    src={course.image}
                    alt={course.title}
                    onError={(e) => {
                      e.currentTarget.src = '/images/hero-campus.jpg';
                    }}
                    className="w-full h-full object-cover object-center opacity-35 group-hover:scale-105 group-hover:opacity-45 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#091834] via-[#0d2244]/85 to-transparent" />
                </div>

                <div className="relative z-10 p-6 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-[#111318]/75 backdrop-blur-md border border-white/20 text-xs font-medium text-white">
                    {course.category}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white text-[#163a70] text-[11px] font-bold shadow-sm">
                    {course.tag}
                  </span>
                </div>

                <div className="relative z-10 p-6 pt-12 flex flex-col justify-end">
                  <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug mb-2">
                    {course.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed mb-5">
                    {course.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/learn/${course.slug}`}
                      className="py-2.5 px-3 rounded-xl bg-white text-[#111318] hover:bg-[#eaf0fa] text-xs font-bold tracking-wide flex items-center justify-center gap-1.5 transition-colors group/btn"
                    >
                      <PlayCircle className="w-3.5 h-3.5 text-[#163a70]" />
                      <FramerButtonText>Watch Classes</FramerButtonText>
                    </Link>
                    <Link
                      href={`/contact?course=${encodeURIComponent(course.slug)}`}
                      className="py-2.5 px-3 rounded-xl bg-[#111318]/80 hover:bg-[#111318] text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-white/25 group/enq"
                    >
                      <span>Enquire</span>
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover/enq:translate-x-0.5 group-hover/enq:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        <Reveal delay={0.1} className="mt-10 bg-[#f2f5fb] rounded-2xl p-5 sm:p-6 border border-[#dce3f0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[#4b5565]">
            Enrolled students can sign in with Google or their student account to watch protected lesson recordings and track module progress.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-semibold shrink-0 whitespace-nowrap btn-framer group"
          >
            <FramerButtonText>Open Student Portal</FramerButtonText>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
