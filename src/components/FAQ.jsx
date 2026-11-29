'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus } from 'lucide-react';
import { FAQS } from '../data/content';
import { Reveal, FRAMER_EASE } from './motion/LerovaMotion';

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleFAQ = (index) => {
    setOpenIndex(openIndex === index ? -1 : index);
  };

  return (
    <section id="faq" className="px-3 sm:px-4 py-8">
      <div className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 border border-[#dce3f0]">
        <Reveal className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#163a70] text-white text-xs font-semibold uppercase tracking-wider mb-4">
            Parent & Student Guide
          </span>
          <h2 className="text-3xl sm:text-5xl font-sans font-bold text-[#111318] tracking-tight mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-base sm:text-lg text-[#4b5565]">
            Clear answers for students and parents considering Ikonic Education in Bikaner.
          </p>
        </Reveal>

        <div className="max-w-3xl mx-auto flex flex-col gap-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <Reveal key={idx} delay={idx * 0.04} y={16}>
                <motion.div
                  layout
                  transition={{ duration: 0.3, ease: FRAMER_EASE }}
                  className={`rounded-[20px] transition-colors duration-300 border ${
                    isOpen
                      ? 'bg-white border-[#163a70] shadow-md shadow-[#0d2244]/5 p-6'
                      : 'bg-[#f2f5fb] hover:bg-[#eaf0fa] border-[#dce3f0] p-5'
                  }`}
                >
                  <button
                    onClick={() => toggleFAQ(idx)}
                    className="w-full flex items-center justify-between text-left gap-4"
                    aria-expanded={isOpen}
                  >
                    <span
                      className={`text-base sm:text-lg font-bold tracking-tight ${
                        isOpen ? 'text-[#163a70]' : 'text-[#111318]'
                      }`}
                    >
                      {faq.question}
                    </span>

                    <motion.div
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.25, ease: FRAMER_EASE }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-[#163a70] text-white'
                          : 'bg-white text-[#111318] border border-[#dce3f0]'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </motion.div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: FRAMER_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 pt-4 border-t border-[#dce3f0]">
                          <p className="text-sm sm:text-base text-[#4b5565] leading-relaxed">
                            {faq.answer}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
