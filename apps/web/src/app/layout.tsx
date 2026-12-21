import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'The Grand Hanthana | Luxury Mountain Sanctuary in Kandy',
  description:
    'A serene boutique hotel nestled in the misty Hanthana mountain range of Kandy, Sri Lanka.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Noto+Serif+Display:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
