import type { MetadataRoute } from 'next';

/**
 * Generates robots.txt policy allowing public marketing/auth pages
 * while blocking authenticated student, admin, and API routes.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXTAUTH_URL || 'https://ikonic-education.vercel.app'
  ).replace(/\/$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/about', '/services', '/contact', '/login'],
        disallow: ['/admin', '/dashboard', '/learn', '/register-profile', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
