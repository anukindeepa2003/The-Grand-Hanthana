'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface DayRhythmEntry {
  timeLabel?: string;
  title: string;
  description: string;
  imageUrl?: string;
  imageAlt?: string;
}

const DEFAULT_ENTRIES: DayRhythmEntry[] = [
  {
    timeLabel: 'Morning',
    title: 'Morning',
    description:
      'Fresh single-estate Ceylon tea on your private balcony and highland breakfast as mist clears from the ridge.',
    imageUrl: '/images/seed/hanthana-tea-harvest.webp',
    imageAlt: 'Morning mist over Hanthana Ceylon tea hills',
  },
  {
    timeLabel: 'Afternoon',
    title: 'Afternoon',
    description:
      'Quiet walks into Dunumadalawa cloud forest, a calm afternoon book, and cool mountain air.',
    imageUrl: '/images/seed/about-hero.webp',
    imageAlt: 'Sea of clouds across the Hanthana mountain slopes',
  },
  {
    timeLabel: 'Evening',
    title: 'Evening',
    description:
      'Candlelit Kandyan dining on our panoramic terrace as lanterns glow above Kandy valley.',
    imageUrl: '/images/seed/outside-terrace.webp',
    imageAlt: 'Candlelit evening dining on The Grand Hanthana terrace',
  },
];

const FALLBACK_IMAGES = [
  '/images/seed/hanthana-tea-harvest.webp',
  '/images/seed/about-hero.webp',
  '/images/seed/outside-terrace.webp',
];

export function RoomsDayRhythm({
  eyebrow = 'A day here',
  headlinePrimary = 'Slow mornings,',
  headlineMuted = 'late evenings',
  entries,
}: {
  eyebrow?: string;
  headlinePrimary?: string;
  headlineMuted?: string;
  entries?: DayRhythmEntry[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const items = entries && entries.length > 0 ? entries : DEFAULT_ENTRIES;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    const cards = Array.from(el.querySelectorAll<HTMLElement>('.han-rhythm-card'));
    if (!cards.length) return;

    const ctx = gsap.context(() => {
      cards.forEach((card, idx) => {
        const startY = 34 + idx * 18;
        const endY = -14 - idx * 10;
        gsap.fromTo(
          card,
          { y: startY },
          {
            y: endY,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              end: 'bottom 15%',
              scrub: 0.7,
            },
          },
        );
      });
    }, el);

    return () => ctx.revert();
  }, [items.length]);

  const offsetClasses = ['lg:mt-0', 'lg:mt-16', 'lg:mt-32'];

  return (
    <section
      ref={sectionRef}
      className="overflow-hidden bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)] sm:py-28"
    >
      <div className="container-wide">
        <div className="han-blur-stagger max-w-2xl space-y-3">
          <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">{eyebrow}</p>
          <h2 className="han-word-reveal text-display-h2">
            {headlinePrimary}{' '}
            <span className="text-[var(--ink-inverse-muted)]">{headlineMuted}</span>
          </h2>
        </div>

        <div className="mt-14 grid gap-8 md:grid-cols-3 lg:gap-10">
          {items.map((item, idx) => {
            const imgSrc = item.imageUrl || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];
            const offset = offsetClasses[idx % offsetClasses.length];
            return (
              <article
                key={`${item.title}-${idx}`}
                className={`han-rhythm-card group space-y-4 ${offset}`}
              >
                <div className="han-image-reveal aspect-[4/3] overflow-hidden rounded-[18px] bg-white/5">
                  <img
                    src={imgSrc}
                    alt={item.imageAlt || item.title}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="space-y-1.5 pt-1">
                  <h3 className="font-display text-2xl font-normal text-[var(--surface-canvas)]">
                    {item.title || item.timeLabel}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-inverse-muted)]">
                    {item.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
