'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function RoomsPreFooterCta({
  headlinePrimary = 'Choose your room,',
  headlineMuted = 'then your dates.',
  description = 'Single-estate Ceylon tea at dawn, misty ridge views, and $0 charged today with a complimentary 24-hour hold.',
  primaryCtaLabel = 'Check availability',
  primaryCtaHref = '/book',
  secondaryCtaLabel = 'Ask us a question',
  secondaryCtaHref = '/contact',
  imageUrl = '/images/seed/hero-hanthana.webp',
  imageAlt = 'Golden morning light over the Hanthana tea hills',
}: {
  headlinePrimary?: string;
  headlineMuted?: string;
  description?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  imageUrl?: string;
  imageAlt?: string;
}) {
  const wrapRef = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        img,
        { scale: 1.12, yPercent: -4 },
        {
          scale: 1,
          yPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 95%',
            end: 'bottom 15%',
            scrub: 0.6,
          },
        },
      );
    }, wrap);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={wrapRef} className="pt-8 pb-20 sm:pb-28">
      <div className="container-wide">
        {/* Wide Panoramic Banner */}
        <div className="relative h-60 overflow-hidden rounded-[24px] sm:h-72 lg:h-[340px]">
          <img
            ref={imgRef}
            src={imageUrl}
            alt={imageAlt}
            className="h-full w-full object-cover will-change-transform"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#1B2B22]/25" />
        </div>

        {/* Overlapping Floating Editorial Card */}
        <div className="han-blur-in relative z-10 mx-auto -mt-20 max-w-2xl rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-6 py-10 text-center shadow-lg sm:-mt-28 sm:px-12 sm:py-12">
          <h2 className="han-word-reveal text-display-h2 leading-[1.04]">
            {headlinePrimary}
            <br />
            <span className="text-[var(--surface-inverse)]">{headlineMuted}</span>
          </h2>
          {description && (
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--ink-muted)]">
              {description}
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-5">
            <Link
              href={primaryCtaHref}
              className="rounded-full bg-[var(--accent-primary)] px-7 py-3 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
            >
              {primaryCtaLabel}
            </Link>
            {secondaryCtaLabel && (
              <Link
                href={secondaryCtaHref}
                className="link-editorial text-sm text-[var(--surface-inverse)]"
              >
                {secondaryCtaLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
