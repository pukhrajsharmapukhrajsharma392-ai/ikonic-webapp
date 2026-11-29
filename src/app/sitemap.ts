import type { MetadataRoute } from 'next';

/**
 * Generates sitemap.xml for publicly indexable Ikonic Education routes.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (
    process.env.NEXTAUTH_URL || 'https://ikonic-education.vercel.app'
  ).replace(/\/$/, '');

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];
}
