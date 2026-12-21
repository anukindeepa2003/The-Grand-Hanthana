'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import type { PublicSiteSettings } from '@/lib/types';
import { RateTierSwitcher } from '@/components/public/RateTierSwitcher';

const NAV_LINKS = [
  { href: '/accommodation', label: 'Accommodation' },
  { href: '/experiences', label: 'Experiences' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function GlassHeader({ settings }: { settings: PublicSiteSettings }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  return (
    <>
      <header
        className={`fixed top-0 right-0 left-0 z-50 transition-all duration-300 ${
          scrolled ? 'px-3 pt-3 sm:px-6' : 'px-3 pt-3 sm:px-6 sm:pt-4'
        }`}
      >
        <div
          className={`glass-header mx-auto flex items-center justify-between transition-all duration-300 ${
            scrolled
              ? 'max-w-3xl rounded-[18px] px-4 py-2.5 shadow-lg'
              : 'max-w-[80rem] rounded-[18px] px-5 py-3 shadow-sm'
          }`}
        >
          {/* Left: Mobile / Scrolled Menu Trigger OR Inline Desktop Links */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--surface-inverse)] transition hover:bg-[var(--surface-tint)] ${
                scrolled ? 'inline-flex' : 'inline-flex lg:hidden'
              }`}
            >
              <Menu className="h-4 w-4" />
            </button>

            {!scrolled && (
              <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
                {NAV_LINKS.slice(0, 3).map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-sm font-medium tracking-wide transition hover:opacity-75 ${
                      pathname === link.href
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--surface-inverse)]'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          {/* Center: Editorial Serif Wordmark */}
          <Link
            href="/"
            className="text-center font-display text-lg tracking-wide text-[var(--surface-inverse)] sm:text-xl"
          >
            {settings.propertyName}
          </Link>

          {/* Right: Links + Rate Tier + Dark Pill CTA */}
          <div className="flex items-center gap-4">
            {!scrolled && (
              <nav className="hidden items-center gap-5 lg:flex" aria-label="Secondary">
                {NAV_LINKS.slice(3).map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-sm font-medium tracking-wide transition hover:opacity-75 ${
                      pathname === link.href
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--surface-inverse)]'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
                <RateTierSwitcher compact />
              </nav>
            )}

            <Link
              href="/book"
              className="rounded-full bg-[var(--surface-inverse)] px-4 py-2 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] transition hover:opacity-90 sm:px-5 sm:py-2.5 sm:text-sm"
            >
              Book Now
            </Link>
          </div>
        </div>
      </header>

      {/* Rounded Glass Navigation Drawer (Atheria signature) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center p-4 pt-6">
          <div
            className="fixed inset-0 bg-[#1B2B22]/30 backdrop-blur-md"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <span className="font-display text-lg">{settings.propertyName}</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-4 divide-y divide-[var(--border-subtle)]">
              <Link
                href="/"
                className="block py-3.5 font-display text-2xl text-[var(--surface-inverse)]"
              >
                Home
              </Link>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="block py-3.5 font-display text-2xl text-[var(--surface-inverse)]"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/book"
                className="block py-3.5 font-display text-2xl text-[var(--accent-primary)]"
              >
                Reserve Your Stay
              </Link>
            </nav>
            <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <RateTierSwitcher />
              <a
                href={`tel:${settings.phoneLandline.replace(/\s+/g, '')}`}
                className="text-xs font-medium text-[var(--ink-muted)]"
              >
                {settings.phoneLandline}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
