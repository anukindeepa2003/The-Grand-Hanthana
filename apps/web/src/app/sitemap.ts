import type { MetadataRoute } from 'next';
import { getExperiences, getRooms } from '@/lib/api';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = (process.env.PUBLIC_SITE_URL || 'https://grandhanthana.com').replace(
    /\/+$/,
    '',
  );
  const now = new Date();

  const staticRoutes = [
    { url: `${origin}/`, changeFrequency: 'weekly' as const, priority: 1.0 },
    { url: `${origin}/accommodation`, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${origin}/book`, changeFrequency: 'daily' as const, priority: 0.95 },
    { url: `${origin}/experiences`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${origin}/gallery`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${origin}/about`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${origin}/contact`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${origin}/privacy-policy`, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${origin}/terms-and-conditions`, changeFrequency: 'yearly' as const, priority: 0.3 },
  ].map((entry) => ({ ...entry, lastModified: now }));

  const [rooms, experiences] = await Promise.all([getRooms(), getExperiences()]);

  const roomRoutes = rooms.map((r) => ({
    url: `${origin}/accommodation/${r.slug}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  const experienceRoutes = experiences.map((e) => ({
    url: `${origin}/experiences/${e.slug}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...roomRoutes, ...experienceRoutes];
}
