'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import Contact from '../Contact';

/**
 * Reads optional `?course=` slug from the URL and prefills the interactive
 * Contact form inside a Suspense boundary so /contact builds statically.
 */
export default function ContactQueryClient() {
  const searchParams = useSearchParams();
  const initialCourseSlug = searchParams.get('course') || '';
  return <Contact initialCourseSlug={initialCourseSlug} />;
}
