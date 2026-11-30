'use client';

import React from 'react';
import { motion } from 'framer-motion';
import Header from '../Header';
import Footer from '../Footer';
import { FRAMER_EASE } from '../motion/LerovaMotion';

/**
 * Shared layout shell wrapping public marketing pages with persistent Header,
 * smooth entry transition, and consistent Footer.
 */
export default function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa] text-[#111318] selection:bg-[#163a70] selection:text-white">
      <Header />
      <motion.main
        initial={{ opacity: 0.9, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: FRAMER_EASE }}
        className="flex-1"
      >
        {children}
      </motion.main>
      <Footer />
    </div>
  );
}
