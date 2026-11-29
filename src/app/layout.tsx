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

const resolvedSiteUrl = (
  process.env.NEXTAUTH_URL || 'https://ikonic-education.vercel.app'
).replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(resolvedSiteUrl),
  title: {
    default: 'Ikonic Education — Coaching & Academic Institute in Bikaner',
    template: '%s | Ikonic Education',
  },
  description:
    'Trusted tutorial and academic coaching institute in JNV Colony, Bikaner (Est. 2016) offering 11th & 12th (Arts & Commerce), BBA, BE, CA, Commerce, Accounts, English, and IP & CS classes offline and online.',
  keywords: [
    'Ikonic Education',
    'Bikaner coaching institute',
    '11th 12th Commerce Bikaner',
    '11th 12th Arts Bikaner',
    'BBA coaching Bikaner',
    'CA Accounts coaching',
    'IP CS classes Bikaner',
    'Rohit Sir Ikonic Education',
    'Praveen Sir IP CS',
  ],
  icons: {
    icon: '/images/ikonic-logo.jpg',
    shortcut: '/images/ikonic-logo.jpg',
    apple: '/images/ikonic-logo.jpg',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: '/',
    siteName: 'Ikonic Education',
    title: 'Ikonic Education — Academy of Commerce, Arts & Higher Education',
    description:
      'Academic coaching for 11th & 12th (Arts & Commerce), BBA, BE, CA, Accounts, English, and IP & CS in JNV Colony, Bikaner & Online.',
    images: [
      {
        url: '/images/hero-campus.jpg',
        width: 1280,
        height: 720,
        alt: 'Ikonic Education Academy Campus in Bikaner',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ikonic Education — Coaching & Academic Institute in Bikaner',
    description:
      'Concept-first coaching for 11th & 12th (Arts & Commerce), BBA, BE, CA, Accounts, English, and IP & CS.',
    images: ['/images/hero-campus.jpg'],
  },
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
