import type { NextConfig } from 'next';

const internalApiBase = (
  process.env.INTERNAL_API_URL || 'http://127.0.0.1:4000/api'
).replace(/\/+$/, '');
const internalApiOrigin = internalApiBase.replace(/\/api$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@hanthana/shared'],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/:path((?!revalidate).*)',
        destination: `${internalApiBase}/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${internalApiOrigin}/uploads/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/policies',
        destination: '/terms-and-conditions',
        permanent: true,
      },
      {
        source: '/rooms',
        destination: '/accommodation',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
