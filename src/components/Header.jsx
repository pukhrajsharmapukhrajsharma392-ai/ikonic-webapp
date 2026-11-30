'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, X, ShieldCheck, LogOut, LayoutDashboard } from 'lucide-react';
import { NAV_LINKS, INSTITUTE_INFO } from '../data/content';
import { FRAMER_EASE, FramerButtonText } from './motion/LerovaMotion';

export default function Header() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isRouteActive = (href) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isAdmin = session?.user?.role === 'ADMIN';

  return (
    <>
      {/* Top Header State — Logo-based Navy Blue accent top rule on crisp White */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: scrolled ? 0 : 1, y: scrolled ? -16 : 0 }}
        transition={{ duration: 0.35, ease: FRAMER_EASE }}
        className={`fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t-[3px] border-t-[#163a70] border-b border-b-[#dce3f0] px-4 sm:px-6 py-2.5 ${
          scrolled ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 group whitespace-nowrap shrink-0"
            aria-label="Ikonic Education Home"
          >
            <img
              src={INSTITUTE_INFO.logo}
              alt="Ikonic Education logo"
              className="h-9 sm:h-10 w-auto object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
            />
            <div className="leading-tight">
              <span className="block font-sans font-bold text-base sm:text-lg tracking-tight text-[#111318]">
                Ikonic <span className="text-[#163a70]">Education</span>
              </span>
              <span className="hidden xl:block text-[9px] font-bold tracking-[0.18em] uppercase text-[#4b5565]">
                Academy of Commerce & Arts
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-1 bg-[#f2f5fb] px-2 py-1 rounded-full border border-[#dce3f0]"
          >
            {NAV_LINKS.map((link) => {
              const active = isRouteActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-tight whitespace-nowrap transition-all duration-200 ${
                    active
                      ? 'bg-[#163a70] text-white shadow-sm'
                      : 'text-[#4b5565] hover:text-[#111318] hover:bg-white'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {session?.user ? (
              <>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="hidden sm:inline-flex bg-[#111318] hover:bg-[#163a70] text-white px-4 py-2 rounded-full text-xs font-semibold items-center gap-1.5 whitespace-nowrap group transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-white" />
                    <FramerButtonText>Admin</FramerButtonText>
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  className="hidden sm:inline-flex bg-[#163a70] hover:bg-[#0d2244] text-white px-4 py-2 rounded-full text-xs font-semibold btn-framer shadow-sm items-center gap-1.5 whitespace-nowrap group"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <FramerButtonText>My Classes</FramerButtonText>
                </Link>
                <button
                  onClick={() => signOut({ callbackUrl: '/' })}
                  className="hidden md:inline-flex p-2 rounded-full bg-[#f2f5fb] hover:bg-[#dce3f0] text-[#111318] border border-[#dce3f0] transition-transform hover:scale-105"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="hidden sm:inline-flex bg-[#163a70] hover:bg-[#0d2244] text-white px-5 py-2 rounded-full text-xs font-semibold tracking-wide btn-framer shadow-sm items-center gap-1.5 whitespace-nowrap group"
              >
                <FramerButtonText>Student Login</FramerButtonText>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-90 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            )}

            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden bg-[#111318] hover:bg-[#163a70] text-white px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 btn-framer whitespace-nowrap group transition-colors"
              aria-label="Open navigation menu"
            >
              <FramerButtonText>Menu</FramerButtonText>
              <span className="text-white/75 transition-transform duration-300 group-hover:rotate-90">+</span>
            </button>
          </div>
        </div>
      </motion.header>

      {/* Scrolled Floating Sticky Pill Bar */}
      <AnimatePresence>
        {scrolled && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed top-3 left-0 right-0 z-50 px-4 pointer-events-none"
          >
            <div className="max-w-[960px] mx-auto bg-white/95 backdrop-blur-lg rounded-full px-4 py-1.5 border border-[#dce3f0] shadow-lg shadow-[#0d2244]/10 flex items-center justify-between pointer-events-auto">
              <Link
                href="/"
                className="flex items-center gap-2 pl-1 group whitespace-nowrap"
                aria-label="Ikonic Education Home"
              >
                <img
                  src={INSTITUTE_INFO.logo}
                  alt="Ikonic Education logo"
                  className="h-8 w-auto object-contain mix-blend-multiply"
                />
                <span className="font-sans font-bold text-sm tracking-tight text-[#111318]">
                  Ikonic <span className="text-[#163a70]">Education</span>
                </span>
              </Link>

              <nav aria-label="Compact Navigation" className="hidden md:flex items-center gap-1">
                {NAV_LINKS.map((link) => {
                  const active = isRouteActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      className={`px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#163a70] text-white shadow-sm'
                          : 'text-[#4b5565] hover:text-[#163a70] hover:bg-[#f2f5fb]'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2">
                <Link
                  href={session?.user ? (isAdmin ? '/admin' : '/dashboard') : '/login'}
                  className="bg-[#163a70] hover:bg-[#0d2244] text-white px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap group"
                >
                  <FramerButtonText>
                    {session?.user ? (isAdmin ? 'Admin' : 'Portal') : 'Login'}
                  </FramerButtonText>
                </Link>
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className="md:hidden bg-[#111318] hover:bg-[#163a70] text-white px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 btn-framer whitespace-nowrap group transition-colors"
                  aria-label="Open navigation menu"
                >
                  <FramerButtonText>Menu</FramerButtonText>
                  <span className="text-white/70 transition-transform duration-300 group-hover:rotate-90">+</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Slide-out Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-[#0d2244]/50 backdrop-blur-sm flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white h-full p-6 flex flex-col justify-between shadow-2xl border-l-4 border-[#163a70]"
            >
              <div>
                <div className="flex items-center justify-between pb-6 border-b border-[#dce3f0]">
                  <Link
                    href="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5"
                  >
                    <img
                      src={INSTITUTE_INFO.logo}
                      alt="Ikonic Education logo"
                      className="h-10 w-auto object-contain mix-blend-multiply"
                    />
                    <span className="font-sans font-bold text-base tracking-tight text-[#111318]">
                      Ikonic <span className="text-[#163a70]">Education</span>
                    </span>
                  </Link>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-9 h-9 rounded-full bg-[#f2f5fb] hover:bg-[#163a70] hover:text-white flex items-center justify-center text-[#111318] transition-all"
                    aria-label="Close navigation menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav aria-label="Mobile Navigation" className="py-6 flex flex-col gap-2">
                  {NAV_LINKS.map((link, idx) => {
                    const active = isRouteActive(link.href);
                    return (
                      <motion.div
                        key={link.href}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.04 + idx * 0.04, duration: 0.28, ease: FRAMER_EASE }}
                      >
                        <Link
                          href={link.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`px-4 py-3.5 rounded-xl text-base font-semibold transition-colors flex items-center justify-between group ${
                            active
                              ? 'bg-[#163a70] text-white shadow-sm'
                              : 'text-[#111318] hover:bg-[#f2f5fb] hover:text-[#163a70]'
                          }`}
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight
                            className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                              active ? 'text-white' : 'text-[#163a70]'
                            }`}
                          />
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-6 border-t border-[#dce3f0] flex flex-col gap-2.5">
                {session?.user ? (
                  <>
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-3 bg-[#163a70] hover:bg-[#0d2244] text-white text-center rounded-full text-sm font-semibold shadow-sm"
                    >
                      Open Student Classes
                    </Link>
                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-full py-3 bg-[#111318] text-white text-center rounded-full text-sm font-semibold"
                      >
                        Open Admin Dashboard
                      </Link>
                    )}
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        signOut({ callbackUrl: '/' });
                      }}
                      className="w-full py-2.5 bg-[#f2f5fb] text-[#111318] rounded-full text-xs font-semibold"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-3 bg-[#163a70] hover:bg-[#0d2244] text-white text-center rounded-full text-sm font-semibold shadow-sm"
                  >
                    Student Portal / Sign In
                  </Link>
                )}
                <p className="text-center text-xs text-[#4b5565] pt-1">
                  House No. 1st E 165, Near PNB Bank, JNV Colony, Bikaner
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
