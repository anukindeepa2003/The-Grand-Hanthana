'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';

export interface FloatingPhoto {
  url: string;
  alt: string;
}

const DEFAULT_FLOATING: FloatingPhoto[] = [
  { url: '/images/seed/about-story.webp', alt: 'Colonial lobby and Kandyan hospitality' },
  { url: '/images/seed/room-1.webp', alt: 'Grand Deluxe Family Suite mountain view' },
  { url: '/images/seed/dining-table.webp', alt: 'Candlelit terrace dining above Kandy' },
  { url: '/images/seed/hanthana-tea-harvest.webp', alt: 'Misty Hanthana Ceylon tea hills' },
];

const CARD_DIRECTIONS = [
  { dirX: 1, dirY: 1, floatClass: 'han-float-a' },
  { dirX: -1, dirY: 0.45, floatClass: 'han-float-b' },
  { dirX: -1, dirY: -0.9, floatClass: 'han-float-c' },
  { dirX: 1, dirY: 0.65, floatClass: 'han-float-d' },
];

export function FloatingStoryStage({
  eyebrow,
  headlinePrimary,
  headlineMuted,
  body,
  quote,
  ctaLabel,
  ctaHref,
  images,
}: {
  eyebrow: string;
  headlinePrimary: string;
  headlineMuted: string;
  body: string;
  quote?: string;
  ctaLabel?: string;
  ctaHref?: string;
  images?: FloatingPhoto[];
}) {
  const stageRef = useRef<HTMLElement>(null);

  const photos = Array.from({ length: 4 }, (_, i) => {
    const provided = images?.[i];
    return provided?.url ? provided : DEFAULT_FLOATING[i];
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    const cards = Array.from(stage.querySelectorAll<HTMLElement>('[data-han-float-card]'));
    if (!cards.length) return;

    const strength = 28;
    const setters = cards.map((card, i) => ({
      qx: gsap.quickTo(card, 'x', { duration: 0.75, ease: 'power3.out' }),
      qy: gsap.quickTo(card, 'y', { duration: 0.75, ease: 'power3.out' }),
      dirX: CARD_DIRECTIONS[i]?.dirX ?? 1,
      dirY: CARD_DIRECTIONS[i]?.dirY ?? 1,
    }));

    const onMove = (e: MouseEvent) => {
      const rect = stage.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      for (const s of setters) {
        s.qx(relX * strength * s.dirX);
        s.qy(relY * strength * s.dirY);
      }
    };

    const onLeave = () => {
      for (const s of setters) {
        s.qx(0);
        s.qy(0);
      }
    };

    stage.addEventListener('mousemove', onMove);
    stage.addEventListener('mouseleave', onLeave);
    return () => {
      stage.removeEventListener('mousemove', onMove);
      stage.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <section ref={stageRef} className="overflow-hidden py-20 sm:py-28">
      <div className="container-wide han-blur-stagger">
        {/* Top Floating Photo Row */}
        <div className="mb-8 grid grid-cols-2 items-end gap-4 sm:gap-8 lg:mb-4 lg:flex lg:justify-between">
          <div
            data-han-float-card
            className="han-blur-item lg:w-[270px] lg:-translate-x-2"
          >
            <div className={`${CARD_DIRECTIONS[0].floatClass} overflow-hidden rounded-[18px] border-4 border-[var(--surface-raised)] shadow-lg`}>
              <img
                src={photos[0].url}
                alt={photos[0].alt}
                className="h-44 w-full object-cover sm:h-52 lg:h-48"
              />
            </div>
          </div>

          <div
            data-han-float-card
            className="han-blur-item translate-y-4 lg:w-[240px] lg:translate-y-8"
          >
            <div className={`${CARD_DIRECTIONS[1].floatClass} overflow-hidden rounded-[18px] border-4 border-[var(--surface-raised)] shadow-lg`}>
              <img
                src={photos[1].url}
                alt={photos[1].alt}
                className="h-44 w-full object-cover sm:h-52 lg:h-44"
              />
            </div>
          </div>
        </div>

        {/* Center Editorial Story Copy */}
        <div className="han-blur-item mx-auto max-w-2xl py-6 text-center lg:py-4">
          <p className="text-eyebrow inline-block rounded-full bg-[var(--surface-tint)] px-4 py-1.5 text-[var(--surface-inverse)]">
            {eyebrow}
          </p>
          <h2 className="han-word-reveal text-display-h2 mt-5">
            {headlinePrimary}{' '}
            <span className="text-[var(--ink-muted)]">{headlineMuted}</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[var(--ink-muted)]">
            {body}
          </p>
          {quote && (
            <p className="mx-auto mt-4 max-w-lg font-display text-lg italic text-[var(--surface-inverse)]/80">
              &ldquo;{quote}&rdquo;
            </p>
          )}
          {ctaLabel && ctaHref && (
            <div className="mt-7">
              <Link href={ctaHref} className="link-editorial">
                {ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Bottom Floating Photo Row */}
        <div className="mt-8 grid grid-cols-2 items-start gap-4 sm:gap-8 lg:mt-4 lg:flex lg:justify-between">
          <div
            data-han-float-card
            className="han-blur-item lg:w-[250px] lg:-translate-y-4 lg:translate-x-6"
          >
            <div className={`${CARD_DIRECTIONS[2].floatClass} overflow-hidden rounded-[18px] border-4 border-[var(--surface-raised)] shadow-lg`}>
              <img
                src={photos[2].url}
                alt={photos[2].alt}
                className="h-44 w-full object-cover sm:h-52 lg:h-44"
              />
            </div>
          </div>

          <div
            data-han-float-card
            className="han-blur-item -translate-y-2 lg:w-[280px] lg:-translate-y-8"
          >
            <div className={`${CARD_DIRECTIONS[3].floatClass} overflow-hidden rounded-[18px] border-4 border-[var(--surface-raised)] shadow-lg`}>
              <img
                src={photos[3].url}
                alt={photos[3].alt}
                className="h-44 w-full object-cover sm:h-52 lg:h-48"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
