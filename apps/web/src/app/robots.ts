import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const origin = (process.env.PUBLIC_SITE_URL || 'https://grandhanthana.com').replace(
    /\/+$/,
    '',
  );
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/admin/', '/api/', '/booking/'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
