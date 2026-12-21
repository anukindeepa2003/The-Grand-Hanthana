import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import type { PublicSiteSettings } from '@/lib/types';

export function DarkFooter({ settings }: { settings: PublicSiteSettings }) {
  const socials = [
    { label: 'Instagram', href: settings.socialLinksJson?.instagram },
    { label: 'Facebook', href: settings.socialLinksJson?.facebook },
    { label: 'TikTok', href: settings.socialLinksJson?.tiktok },
    { label: 'TripAdvisor', href: settings.socialLinksJson?.tripadvisor },
    { label: 'Booking.com', href: settings.socialLinksJson?.bookingComPropertyUrl },
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));

  return (
    <footer className="han-footer-reveal px-2.5 pb-2.5 sm:px-4 sm:pb-4">
      <div className="relative mx-auto max-w-[1700px] overflow-hidden rounded-[28px] bg-[var(--surface-inverse)] px-6 pt-14 pb-8 text-[var(--surface-canvas)] sm:px-12 lg:px-16">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Identity & Contact */}
          <div className="han-footer-item space-y-5 lg:col-span-5">
            <p className="text-eyebrow text-[var(--accent-on-dark)]">
              Est. {settings.establishedYear} · {settings.elevationLabel}
            </p>
            <h2 className="font-display text-3xl leading-tight font-normal sm:text-4xl">
              Stay close to {settings.propertyName},{' '}
              <span className="text-[var(--ink-inverse-muted)]">
                above the mist of Kandy.
              </span>
            </h2>
            <div className="space-y-2.5 pt-2 text-sm text-[var(--ink-inverse-muted)]">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <span>{settings.address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <a
                  href={`tel:${settings.phoneLandline.replace(/\s+/g, '')}`}
                  className="hover:text-[var(--surface-canvas)]"
                >
                  {settings.phoneLandline}
                </a>
                <span>·</span>
                <a
                  href={`tel:${settings.phoneMobile.replace(/\s+/g, '')}`}
                  className="hover:text-[var(--surface-canvas)]"
                >
                  {settings.phoneMobile}
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <a
                  href={`mailto:${settings.email}`}
                  className="hover:text-[var(--surface-canvas)]"
                >
                  {settings.email}
                </a>
              </p>
            </div>

            {socials.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:text-[var(--accent-on-dark)]"
                  >
                    {s.label}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Right 3 Columns */}
          <div className="han-footer-item grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:pl-10">
            <div>
              <p className="text-eyebrow mb-4 text-[var(--accent-on-dark)]">Stay</p>
              <ul className="space-y-2.5 text-sm text-[var(--ink-inverse-muted)]">
                <li>
                  <Link href="/accommodation" className="hover:text-[var(--surface-canvas)]">
                    All Accommodation
                  </Link>
                </li>
                <li>
                  <Link href="/book" className="hover:text-[var(--surface-canvas)]">
                    Reserve Direct
                  </Link>
                </li>
                <li>
                  <Link href="/gallery" className="hover:text-[var(--surface-canvas)]">
                    Gallery
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-eyebrow mb-4 text-[var(--accent-on-dark)]">Experience</p>
              <ul className="space-y-2.5 text-sm text-[var(--ink-inverse-muted)]">
                <li>
                  <Link href="/experiences" className="hover:text-[var(--surface-canvas)]">
                    Facilities &amp; Trails
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[var(--surface-canvas)]">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[var(--surface-canvas)]">
                    Location &amp; Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-eyebrow mb-4 text-[var(--accent-on-dark)]">House</p>
              <ul className="space-y-2.5 text-sm text-[var(--ink-inverse-muted)]">
                <li>
                  <Link href="/privacy-policy" className="hover:text-[var(--surface-canvas)]">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/terms-and-conditions"
                    className="hover:text-[var(--surface-canvas)]"
                  >
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="hover:text-[var(--surface-canvas)]">
                    Staff Portal
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Hairline + Legal */}
        <div className="han-footer-item mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-xs text-[var(--ink-inverse-muted)] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {settings.propertyName}. All rights reserved.
          </p>
          <p>
            Check-in {settings.checkInTime} · Check-out {settings.checkOutTime} ({settings.timezone})
          </p>
        </div>

        {/* Subtle Edge-to-Edge Editorial Serif Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none mt-8 select-none overflow-hidden text-center font-display text-[clamp(3.2rem,10vw,9.5rem)] leading-none tracking-tight text-[var(--surface-canvas)] opacity-[0.09]"
        >
          {settings.propertyName}
        </div>
      </div>
    </footer>
  );
}
