import type { Metadata } from 'next';
import { Manrope, Bodoni_Moda, Inter } from 'next/font/google';
import AuthSessionProvider from '@/components/providers/AuthSessionProvider';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
});

const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['400', '600', '700'],
  variable: '--font-bodoni',
  adjustFontFallback: false,
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Ikonic Education — Coaching & Academic Institute in Bikaner',
  description:
    'Trusted tutorial and academic coaching institute in JNV Colony, Bikaner (Est. 2016) supporting BBA, BE, CA, Commerce, Accounts, and English with protected student video classes.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${bodoni.variable} ${inter.variable} scroll-smooth`}
    >
      <body className="bg-[#f4f6fa] text-[#111318] font-sans antialiased selection:bg-[#163a70] selection:text-white">
        <AuthSessionProvider>{children}</AuthSessionProvider>
      </body>
    </html>
  );
}
