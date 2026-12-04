const isProd = process.env.NODE_ENV === 'production';
const useHttpsEnforcement =
  process.env.VERCEL === '1' || Boolean(process.env.NEXTAUTH_URL?.startsWith('https://'));

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://www.youtube.com https://s.ytimg.com https://sdk.cashfree.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://lh3.googleusercontent.com https://i.ytimg.com",
  "font-src 'self' data:",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://sdk.cashfree.com https://payments.cashfree.com https://payments-test.cashfree.com",
  "connect-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://api.cashfree.com https://sandbox.cashfree.com https://sdk.cashfree.com",
  "media-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com https://payments.cashfree.com https://payments-test.cashfree.com",
  "frame-ancestors 'self'",
  ...(useHttpsEnforcement ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'Content-Security-Policy',
    value: cspDirectives,
  },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
