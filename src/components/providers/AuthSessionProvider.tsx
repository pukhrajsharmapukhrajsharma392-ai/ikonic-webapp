'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { SessionProvider } from 'next-auth/react';

export default function AuthSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <SessionProvider>{children}</SessionProvider>
    </MotionConfig>
  );
}
