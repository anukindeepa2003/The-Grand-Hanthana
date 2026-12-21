import type { Metadata } from 'next';
import { Manrope, Noto_Serif_Display } from 'next/font/google';
import './globals.css';

const notoSerifDisplay = Noto_Serif_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-noto-serif-display',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'The Grand Hanthana | Luxury Mountain Sanctuary in Kandy',
  description:
    'A serene boutique hotel nestled in the misty Hanthana mountain range of Kandy, Sri Lanka.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${notoSerifDisplay.variable} ${manrope.variable}`}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
