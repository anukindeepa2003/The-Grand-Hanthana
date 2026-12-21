'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ArrowUpRight, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { buildWhatsAppUrl } from '@hanthana/shared';
import type { MenuShowcaseData, PublicSiteSettings } from '@/lib/types';
import { RateTierSwitcher } from '@/components/public/RateTierSwitcher';

const PRIMARY_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/accommodation', label: 'Rooms & Suites' },
  { href: '/experiences', label: 'Experiences & Dining' },
  { href: '/gallery', label: 'Photo Gallery' },
  { href: '/about', label: 'Our Story' },
  { href: '/contact', label: 'Location & Contact' },
  { href: '/book', label: 'Reserve Direct' },
];

const DESKTOP_LEFT_LINKS = [
  { href: '/accommodation', label: 'Rooms' },
  { href: '/experiences', label: 'Experiences' },
  { href: '/gallery', label: 'Gallery' },
];

const DESKTOP_RIGHT_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

const DEFAULT_SHOWCASE: MenuShowcaseData = {
  eyebrow: 'The Grand Hanthana',
  featuredCard: {
    title: 'The Sanctuary',
    subtitle: 'Perched at 2,500 ft above Kandy’s misty tea hills.',
    href: '/about',
    imageUrl: '/images/seed/hero-hanthana.webp',
    imageAlt: 'Sunrise over Hanthana tea hills and Kandy peaks',
  },
  topCard: {
    title: 'Rooms & Suites',
    subtitle: 'Six serene sanctuaries with mountain balconies.',
    href: '/accommodation',
    imageUrl: '/images/seed/room-1.webp',
    imageAlt: 'Grand Deluxe Family Suite with panoramic balcony',
  },
  bottomCard: {
    title: 'Hanthana & Kandy',
    subtitle: 'Cloud-forest trails, tea estates & Sacred Kandy.',
    href: '/experiences',
    imageUrl: '/images/seed/kandy-temple.webp',
    imageAlt: 'Illuminated Sri Dalada Maligawa reflected on Kandy Lake',
  },
};

export function GlassHeader({
  settings,
  menuShowcase,
}: {
  settings: PublicSiteSettings;
  menuShowcase?: MenuShowcaseData | null;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);

  const backdropRef = useRef<HTMLDivElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const showcase = menuShowcase ?? DEFAULT_SHOWCASE;

  const socials = [
    { label: 'IG', name: 'Instagram', href: settings.socialLinksJson?.instagram },
    { label: 'FB', name: 'Facebook', href: settings.socialLinksJson?.facebook },
    { label: 'TT', name: 'TikTok', href: settings.socialLinksJson?.tiktok },
    { label: 'TA', name: 'TripAdvisor', href: settings.socialLinksJson?.tripadvisor },
  ].filter((s): s is { label: string; name: string; href: string } => Boolean(s.href));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeCurtain = useCallback(() => {
    if (!mounted) return;
    setIsOpen(false);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const curtain = curtainRef.current;
    const backdrop = backdropRef.current;

    tlRef.current?.kill();
    if (reduced || !curtain || !backdrop) {
      setMounted(false);
      document.body.style.overflow = '';
      return;
    }

    const items = curtain.querySelectorAll('[data-menu-stagger]');
    const tl = gsap.timeline({
      onComplete: () => {
        setMounted(false);
        document.body.style.overflow = '';
      },
    });
    tl.to(items, {
      opacity: 0,
      y: -12,
      duration: 0.22,
      stagger: 0.012,
      ease: 'power2.in',
    })
      .to(
        curtain,
        {
          yPercent: -100,
          duration: 0.48,
          ease: 'power3.inOut',
        },
        '-=0.12',
      )
      .to(
        backdrop,
        {
          opacity: 0,
          duration: 0.35,
          ease: 'power2.in',
        },
        '<',
      );
    tlRef.current = tl;
  }, [mounted]);

  const openCurtain = useCallback(() => {
    tlRef.current?.kill();
    setMounted(true);
    setIsOpen(true);
  }, []);

  // Run GSAP drop-down entrance timeline once curtain mounts
  useEffect(() => {
    if (!mounted || !isOpen) return;
    const curtain = curtainRef.current;
    const backdrop = backdropRef.current;
    if (!curtain || !backdrop) return;

    document.body.style.overflow = 'hidden';

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(curtain, { yPercent: 0 });
      return;
    }

    const cards = curtain.querySelectorAll('[data-menu-card]');
    const navItems = curtain.querySelectorAll('[data-menu-link]');
    const metaItems = curtain.querySelectorAll('[data-menu-meta]');

    gsap.set(backdrop, { opacity: 0 });
    gsap.set(curtain, { yPercent: -100 });
    gsap.set(cards, { opacity: 0, y: 26, filter: 'blur(8px)' });
    gsap.set(navItems, { opacity: 0, y: 18 });
    gsap.set(metaItems, { opacity: 0, y: 14 });

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.to(backdrop, { opacity: 1, duration: 0.45 }, 0)
      .to(curtain, { yPercent: 0, duration: 0.65, ease: 'power3.out' }, 0)
      .to(
        cards,
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.65,
          stagger: 0.09,
          clearProps: 'filter,transform',
        },
        0.22,
      )
      .to(
        navItems,
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.04,
          clearProps: 'transform',
        },
        0.3,
      )
      .to(
        metaItems,
        {
          opacity: 1,
          y: 0,
          duration: 0.48,
          stagger: 0.05,
          clearProps: 'transform',
        },
        0.38,
      );

    tlRef.current = tl;
  }, [mounted, isOpen]);

  // Close on Escape key
  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCurtain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mounted, closeCurtain]);

  // Close cleanly on route change
  useEffect(() => {
    if (mounted) closeCurtain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Restore scroll lock on unmount
  useEffect(() => {
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Ayubowan ${settings.propertyName}! I would like to enquire about a stay.`,
  );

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
              ? 'max-w-[74rem] rounded-[18px] px-4 py-2.5 shadow-lg'
              : 'max-w-[80rem] rounded-[18px] px-5 py-3 shadow-sm'
          }`}
        >
          {/* Left: Always-Visible 3-Line Curtain Menu Trigger + Inline Desktop Links */}
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={isOpen ? closeCurtain : openCurtain}
              aria-expanded={isOpen}
              aria-label="Open navigation menu"
              className="group flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--surface-inverse)] transition hover:border-[var(--surface-inverse)] hover:bg-[var(--surface-tint)]"
            >
              <span className="flex w-4 flex-col gap-[3.5px]" aria-hidden="true">
                <span className="block h-[1.5px] w-full bg-current transition-transform duration-300 group-hover:scale-x-105" />
                <span className="block h-[1.5px] w-3/4 bg-current transition-all duration-300 group-hover:w-full" />
                <span className="block h-[1.5px] w-full bg-current transition-transform duration-300 group-hover:scale-x-105" />
              </span>
            </button>

            <nav
              className="hidden items-center gap-5 lg:flex"
              aria-label="Primary"
              onMouseLeave={() => setHoveredNav(null)}
            >
              {DESKTOP_LEFT_LINKS.map((link) => {
                const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                const isBlurred = hoveredNav !== null && hoveredNav !== link.href;
                const isHovered = hoveredNav === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onMouseEnter={() => setHoveredNav(link.href)}
                    onFocus={() => setHoveredNav(link.href)}
                    onBlur={() => setHoveredNav(null)}
                    className={`text-sm font-medium tracking-wide transition-all duration-300 ease-out ${
                      isBlurred
                        ? 'opacity-40 blur-[2.5px]'
                        : 'opacity-100 blur-0'
                    } ${
                      isHovered || isActive
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--surface-inverse)]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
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
            <nav
              className="hidden items-center gap-5 lg:flex"
              aria-label="Secondary"
              onMouseLeave={() => setHoveredNav(null)}
            >
              {DESKTOP_RIGHT_LINKS.map((link) => {
                const isActive = pathname === link.href;
                const isBlurred = hoveredNav !== null && hoveredNav !== link.href;
                const isHovered = hoveredNav === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onMouseEnter={() => setHoveredNav(link.href)}
                    onFocus={() => setHoveredNav(link.href)}
                    onBlur={() => setHoveredNav(null)}
                    className={`text-sm font-medium tracking-wide transition-all duration-300 ease-out ${
                      isBlurred
                        ? 'opacity-40 blur-[2.5px]'
                        : 'opacity-100 blur-0'
                    } ${
                      isHovered || isActive
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--surface-inverse)]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <RateTierSwitcher compact />
            </nav>

            <Link
              href="/book"
              className="rounded-full bg-[var(--surface-inverse)] px-4 py-2 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] transition hover:opacity-90 sm:px-5 sm:py-2.5 sm:text-sm"
            >
              Book Now
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Width Dark Luxury Drop-Down Curtain Menu (Video 2 Signature) */}
      {mounted && (
        <div
          className="fixed inset-0 z-[100]"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          {/* Dimmed backdrop peeking at the bottom */}
          <div
            ref={backdropRef}
            onClick={closeCurtain}
            className="fixed inset-0 bg-[#0D1611]/65 backdrop-blur-xs"
          />

          {/* Top Drop-Down Dark Tea-Canopy Curtain */}
          <div
            ref={curtainRef}
            className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-b-[28px] border-b border-white/10 bg-[var(--surface-inverse)] text-[var(--surface-canvas)] shadow-2xl lg:max-h-[86vh]"
          >
            {/* Curtain Top Bar */}
            <div className="container-wide flex items-center justify-between border-b border-white/10 py-5">
              <button
                type="button"
                onClick={closeCurtain}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:text-[var(--accent-on-dark)]"
              >
                <X className="h-4 w-4" />
              </button>

              <Link
                href="/"
                onClick={closeCurtain}
                className="text-center font-display text-xl tracking-wide text-[var(--surface-canvas)] sm:text-2xl"
              >
                {settings.propertyName}
                <span className="mt-0.5 block font-body text-[10px] font-semibold tracking-[0.22em] text-[var(--accent-on-dark)] uppercase">
                  Hanthana · Kandy · {settings.elevationLabel}
                </span>
              </Link>

              <Link
                href="/book"
                onClick={closeCurtain}
                className="rounded-full border border-[var(--accent-on-dark)]/70 bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase transition hover:bg-[var(--accent-primary-hover)] sm:px-5 sm:py-2.5"
              >
                Book Now
              </Link>
            </div>

            {/* Curtain Body: Left 3 Editorial Photo Cards + Right Navigation & Contact */}
            <div className="container-wide grid gap-10 py-8 sm:py-10 lg:grid-cols-12 lg:items-stretch lg:py-12">
              {/* LEFT: 3 Asymmetric Photo Showcase Cards (1 Tall Left + 2 Stacked Right) */}
              <div className="grid gap-4 sm:grid-cols-12 lg:col-span-6">
                {/* Tall Left Feature Card */}
                <Link
                  href={showcase.featuredCard.href}
                  onClick={closeCurtain}
                  data-menu-card
                  data-menu-stagger
                  className="group relative overflow-hidden rounded-[16px] border border-white/10 sm:col-span-6"
                >
                  <img
                    src={showcase.featuredCard.imageUrl}
                    alt={showcase.featuredCard.imageAlt}
                    className="h-64 w-full object-cover transition duration-700 group-hover:scale-105 sm:h-full sm:min-h-[370px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E1813]/90 via-[#0E1813]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <p className="font-display text-2xl text-[var(--surface-canvas)]">
                      {showcase.featuredCard.title}
                    </p>
                    {showcase.featuredCard.subtitle && (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--ink-inverse-muted)]">
                        {showcase.featuredCard.subtitle}
                      </p>
                    )}
                  </div>
                </Link>

                {/* Two Stacked Right Landscape Cards */}
                <div className="grid gap-4 sm:col-span-6 sm:grid-rows-2">
                  {[showcase.topCard, showcase.bottomCard].map((card) => (
                    <Link
                      key={card.title}
                      href={card.href}
                      onClick={closeCurtain}
                      data-menu-card
                      data-menu-stagger
                      className="group relative overflow-hidden rounded-[16px] border border-white/10"
                    >
                      <img
                        src={card.imageUrl}
                        alt={card.imageAlt}
                        className="h-44 w-full object-cover transition duration-700 group-hover:scale-105 sm:h-full sm:min-h-[176px]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0E1813]/85 via-[#0E1813]/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
                        <div>
                          <p className="font-display text-xl text-[var(--surface-canvas)]">
                            {card.title}
                          </p>
                          {card.subtitle && (
                            <p className="line-clamp-1 text-[11px] text-[var(--ink-inverse-muted)]">
                              {card.subtitle}
                            </p>
                          )}
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--accent-on-dark)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* RIGHT: Navigation Links Column + Direct Contact / Rate Switcher Column */}
              <div className="grid gap-8 sm:grid-cols-12 lg:col-span-6 lg:pl-8">
                {/* Column 1: Main Navigation */}
                <div className="flex flex-col justify-between sm:col-span-7">
                  <div>
                    <p
                      data-menu-meta
                      data-menu-stagger
                      className="text-eyebrow mb-4 text-[var(--accent-on-dark)]"
                    >
                      {showcase.eyebrow || settings.propertyName}
                    </p>
                    <nav aria-label="Curtain navigation" className="space-y-1">
                      {PRIMARY_LINKS.map((link) => {
                        const active = pathname === link.href;
                        return (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={closeCurtain}
                            data-menu-link
                            data-menu-stagger
                            className={`group flex items-center justify-between py-2 font-display text-2xl transition sm:text-[1.75rem] ${
                              active
                                ? 'text-[var(--accent-on-dark)]'
                                : 'text-[var(--surface-canvas)] hover:translate-x-1.5 hover:text-[var(--accent-on-dark)]'
                            }`}
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight className="h-4 w-4 opacity-0 transition group-hover:opacity-100" />
                          </Link>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Secondary Policy Links */}
                  <div
                    data-menu-meta
                    data-menu-stagger
                    className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-[var(--ink-inverse-muted)]"
                  >
                    <Link
                      href="/privacy-policy"
                      onClick={closeCurtain}
                      className="hover:text-[var(--surface-canvas)]"
                    >
                      Privacy Policy
                    </Link>
                    <Link
                      href="/terms-and-conditions"
                      onClick={closeCurtain}
                      className="hover:text-[var(--surface-canvas)]"
                    >
                      Terms &amp; Conditions
                    </Link>
                    <Link
                      href="/admin"
                      onClick={closeCurtain}
                      className="hover:text-[var(--surface-canvas)]"
                    >
                      Staff Portal
                    </Link>
                  </div>
                </div>

                {/* Column 2: Direct Contact, Rate Tier & Socials */}
                <div className="flex flex-col justify-between space-y-6 border-t border-white/10 pt-6 sm:col-span-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  <div className="space-y-4">
                    <p
                      data-menu-meta
                      data-menu-stagger
                      className="text-eyebrow text-[var(--accent-on-dark)]"
                    >
                      Reservations
                    </p>
                    <div
                      data-menu-meta
                      data-menu-stagger
                      className="space-y-2.5 text-xs text-[var(--ink-inverse-muted)]"
                    >
                      <a
                        href={`tel:${settings.phoneMobile.replace(/\s+/g, '')}`}
                        className="flex items-center gap-2 hover:text-[var(--surface-canvas)]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[var(--accent-on-dark)]" />
                        {settings.phoneMobile}
                      </a>
                      <a
                        href={`tel:${settings.phoneLandline.replace(/\s+/g, '')}`}
                        className="flex items-center gap-2 hover:text-[var(--surface-canvas)]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[var(--accent-on-dark)]" />
                        {settings.phoneLandline}
                      </a>
                      <a
                        href={`mailto:${settings.email}`}
                        className="flex items-center gap-2 hover:text-[var(--surface-canvas)]"
                      >
                        <Mail className="h-3.5 w-3.5 text-[var(--accent-on-dark)]" />
                        {settings.email}
                      </a>
                    </div>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-menu-meta
                      data-menu-stagger
                      className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:text-[var(--accent-on-dark)]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                      WhatsApp Concierge
                    </a>

                    {settings.enableResidentTier && (
                      <div data-menu-meta data-menu-stagger className="pt-2">
                        <p className="mb-2 text-[10px] font-semibold tracking-widest text-[var(--ink-inverse-muted)] uppercase">
                          Rate Currency
                        </p>
                        <RateTierSwitcher />
                      </div>
                    )}
                  </div>

                  {socials.length > 0 && (
                    <div data-menu-meta data-menu-stagger className="flex flex-wrap gap-2">
                      {socials.map((s) => (
                        <a
                          key={s.name}
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={s.name}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-[11px] font-semibold text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:text-[var(--accent-on-dark)]"
                        >
                          {s.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
