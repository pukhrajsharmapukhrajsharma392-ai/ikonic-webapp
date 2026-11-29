'use client';

import React from 'react';
import { INSTITUTE_INFO } from '../data/content';
import { Reveal } from './motion/LerovaMotion';
import { LogoRuleTitle } from './BrandMotifs';

export default function Footer() {
  return (
    <footer className="px-3 sm:px-4 pt-6 pb-12">
      <Reveal className="max-w-[1400px] mx-auto bg-white rounded-[28px] sm:rounded-[36px] p-8 sm:p-14 border border-[#dce3f0] border-t-4 border-t-[#163a70]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#dce3f0]">
          <div className="md:col-span-5 flex flex-col justify-between">
            <div>
              <a href="/#home" className="inline-flex items-center gap-4 mb-5 group" aria-label="Ikonic Education Home">
                <img
                  src={INSTITUTE_INFO.logo}
                  alt="Ikonic Education logo"
                  className="h-16 sm:h-20 w-auto object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                />
                <div>
                  <span className="block font-sans font-bold text-xl sm:text-2xl tracking-tight text-[#111318]">
                    Ikonic <span className="text-[#163a70]">Education</span>
                  </span>
                  <div className="mt-1">
                    <LogoRuleTitle subtitle="ACADEMY OF COMMERCE & ARTS" />
                  </div>
                </div>
              </a>

              <p className="text-sm text-[#4b5565] max-w-sm mb-4 leading-relaxed">
                {INSTITUTE_INFO.tagline}
              </p>

              <p className="text-xs text-[#4b5565] leading-relaxed">
                <strong className="text-[#111318]">Address:</strong> {INSTITUTE_INFO.contact.address}
              </p>
              <p className="text-xs text-[#4b5565] leading-relaxed mt-1">
                <strong className="text-[#111318]">Phone / WhatsApp:</strong>{' '}
                <a href={INSTITUTE_INFO.contact.phoneHref} className="text-[#163a70] font-semibold hover:underline">
                  {INSTITUTE_INFO.contact.phone}
                </a>
              </p>
            </div>
          </div>

          <div className="md:col-span-2 md:col-start-7">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#111318] mb-4">
              Sections
            </h4>
            <ul className="space-y-2.5 text-sm text-[#4b5565]">
              <li><a href="/#home" className="hover:text-[#163a70] transition-colors">Home</a></li>
              <li><a href="/#about" className="hover:text-[#163a70] transition-colors">About Institute</a></li>
              <li><a href="/#courses" className="hover:text-[#163a70] transition-colors">Courses & Subjects</a></li>
              <li><a href="/#why-choose-us" className="hover:text-[#163a70] transition-colors">Why Choose Us</a></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#111318] mb-4">
              Courses & Subjects
            </h4>
            <ul className="space-y-2.5 text-sm text-[#4b5565]">
              <li><a href="/learn/11th-12th-commerce" className="hover:text-[#163a70] transition-colors">11th & 12th Commerce</a></li>
              <li><a href="/learn/11th-12th-arts" className="hover:text-[#163a70] transition-colors">11th & 12th Arts</a></li>
              <li><a href="/learn/bba" className="hover:text-[#163a70] transition-colors">BBA, BE & CA Support</a></li>
              <li><a href="/learn/ip-cs" className="hover:text-[#163a70] transition-colors">IP, CS, Accounts & English</a></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#111318] mb-4">
              Institute
            </h4>
            <ul className="space-y-2.5 text-sm text-[#4b5565]">
              <li><a href="/#teachers" className="hover:text-[#163a70] transition-colors">Our Teachers</a></li>
              <li><a href="/login" className="hover:text-[#163a70] transition-colors">Student Portal</a></li>
              <li><a href="/admin" className="hover:text-[#163a70] transition-colors">Admin Studio</a></li>
              <li className="text-[#163a70] font-semibold">4.8+ Rating on Justdial</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#768294] gap-4">
          <p>© Ikonic Education · Bikaner, Rajasthan (Est. {INSTITUTE_INFO.established})</p>
          <p>Owner & Director: {INSTITUTE_INFO.director.name}</p>
        </div>
      </Reveal>
    </footer>
  );
}
