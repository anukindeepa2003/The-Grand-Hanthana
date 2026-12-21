'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, Flip);

export interface BentoImage {
  url: string;
  alt: string;
  caption?: string;
}

const DEFAULT_BENTO_IMAGES: BentoImage[] = [
  {
    url: '/images/seed/hanthana-valley-sunrise.webp',
    alt: 'Golden sunburst through morning mist in the Hanthana valley',
    caption: 'Hanthana Valley Sunrise',
  },
  {
    url: '/images/seed/hero-hanthana.webp',
    alt: 'Emerald Ceylon tea estates climbing Hanthana peaks',
    caption: 'Ceylon Tea Ridges',
  },
  {
    url: '/images/seed/outside-terrace.webp',
    alt: 'Candlelit terrace dining overlooking Hanthana hills',
    caption: 'Panoramic Ridge Terrace',
  },
  {
    url: '/images/seed/hanthana-tea-harvest.webp',
    alt: 'Tea pluckers on misty emerald Hanthana slopes',
    caption: 'Estate Tea Slopes',
  },
  {
    url: '/images/seed/about-hero.webp',
    alt: 'Sea of clouds drifting above Kandy highlands',
    caption: 'Above the Cloud Forest',
  },
];

export function BentoCameraZoom({ images }: { images?: BentoImage[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const resolved: BentoImage[] = Array.from({ length: 5 }, (_, idx) => {
    const provided = images?.[idx];
    if (provided?.url) return provided;
    return DEFAULT_BENTO_IMAGES[idx];
  });

  useEffect(() => {
    const stage = stageRef.current;
    const grid = gridRef.current;
    if (!stage || !grid) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    const tiles = Array.from(grid.querySelectorAll<HTMLElement>('.han-bento-tile'));
    if (tiles.length < 2) return;

    const ctx = gsap.context(() => {
      grid.classList.add('is-zoomed');
      const finalState = Flip.getState(tiles);
      grid.classList.remove('is-zoomed');

      const flipTween = Flip.to(finalState, {
        simple: true,
        ease: 'none',
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          pin: stage,
          start: 'top 96px',
          end: '+=135%',
          pinSpacing: true,
          scrub: 0.75,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });
      tl.add(flipTween);
    }, stage);

    window.dispatchEvent(new Event('hanthana:layout-settled'));

    return () => {
      grid.classList.remove('is-zoomed');
      ctx.revert();
    };
  }, [images]);

  return (
    <div className="mt-12">
      {/* Desktop: Atheria Scroll-Scrubbed Bento Camera-Zoom */}
      <div ref={stageRef} className="hidden overflow-hidden rounded-[22px] lg:block">
        <div ref={gridRef} className="han-bento-grid">
          {resolved.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={`han-bento-tile han-bento-tile--${idx}`}
            >
              <img
                src={img.url}
                alt={img.alt}
                className="h-full w-full object-cover"
              />
              {img.caption && idx === 0 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B2B22]/75 via-[#1B2B22]/20 to-transparent px-6 py-5">
                  <p className="text-[11px] font-semibold tracking-widest text-[var(--accent-on-dark)] uppercase">
                    2,500 ft · Hanthana Ridge
                  </p>
                  <p className="font-display text-2xl text-[var(--surface-canvas)]">
                    {img.caption}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Mobile & Tablet: Responsive Editorial Bento Collage */}
      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {resolved.map((img, idx) => (
          <div
            key={`mob-${img.url}-${idx}`}
            className={`han-image-reveal overflow-hidden rounded-[16px] ${
              idx === 0 ? 'sm:col-span-2' : ''
            }`}
          >
            <img
              src={img.url}
              alt={img.alt}
              className={`w-full object-cover ${idx === 0 ? 'h-72' : 'h-52'}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
