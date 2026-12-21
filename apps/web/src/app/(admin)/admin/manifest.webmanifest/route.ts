import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json(
    {
      name: 'The Grand Hanthana Admin',
      short_name: 'Hanthana Admin',
      start_url: '/admin',
      scope: '/admin',
      display: 'standalone',
      background_color: '#FAF8F4',
      theme_color: '#1B2B22',
      orientation: 'portrait-primary',
      description: 'Mobile-first hotel bookings, iCal sync, and CMS administration.',
    },
    {
      headers: {
        'Content-Type': 'application/manifest+json',
      },
    },
  );
}
