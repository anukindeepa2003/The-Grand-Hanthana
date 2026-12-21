import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@hanthana/shared'],
  images: {
    unoptimized: true,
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
