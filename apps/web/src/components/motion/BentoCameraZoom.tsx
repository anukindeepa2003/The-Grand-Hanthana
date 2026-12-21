'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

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
  const slotRef = useRef<HTMLDivElement>(null);
  const focalLayerRef = useRef<HTMLDivElement>(null);
  const focalImgRef = useRef<HTMLImageElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);

  const resolved: BentoImage[] = Array.from({ length: 5 }, (_, idx) => {
    const provided = images?.[idx];
    if (provided?.url) return provided;
    return DEFAULT_BENTO_IMAGES[idx];
  });

  useEffect(() => {
    const stage = stageRef.current;
    const grid = gridRef.current;
    const slot = slotRef.current;
    const focalLayer = focalLayerRef.current;
    const focalImg = focalImgRef.current;
    const caption = captionRef.current;
    if (!stage || !grid || !slot || !focalLayer || !focalImg) return;

    const getClipInset = () => {
      const stageRect = stage.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const top = Math.max(0, Math.round(slotRect.top - stageRect.top));
      const right = Math.max(0, Math.round(stageRect.right - slotRect.right));
      const bottom = Math.max(0, Math.round(stageRect.bottom - slotRect.bottom));
      const left = Math.max(0, Math.round(slotRect.left - stageRect.left));
      return `inset(${top}px ${right}px ${bottom}px ${left}px round 16px)`;
    };

    const setInitialClip = () => {
      gsap.set(focalLayer, { clipPath: getClipInset() });
    };

    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(min-width: 1024px)').matches
    ) {
      setInitialClip();
      return;
    }

    const outerTiles = [
      grid.querySelector<HTMLElement>('.han-bento-tile--1'),
      grid.querySelector<HTMLElement>('.han-bento-tile--2'),
      grid.querySelector<HTMLElement>('.han-bento-tile--3'),
      grid.querySelector<HTMLElement>('.han-bento-tile--4'),
    ];

    const ctx = gsap.context(() => {
      setInitialClip();

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          pin: stage,
          start: 'top 92px',
          end: '+=115%',
          pinSpacing: true,
          scrub: 0.55,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      // Smoothly expand the center focal photo from its exact bento slot to full-bleed
      tl.fromTo(
        focalLayer,
        { clipPath: () => getClipInset() },
        {
          clipPath: 'inset(0px 0px 0px 0px round 22px)',
          ease: 'power2.inOut',
          duration: 1,
        },
        0,
      );

      // Gentle cinematic camera push-in without aspect distortion
      tl.fromTo(
        focalImg,
        { scale: 1.08 },
        { scale: 1, ease: 'power2.out', duration: 1 },
        0,
      );

      // Glide outer 4 tiles outward and fade smoothly behind the expanding center frame
      const vectors: Array<{ xPercent: number; yPercent: number }> = [
        { xPercent: -55, yPercent: -25 },
        { xPercent: 55, yPercent: -25 },
        { xPercent: -45, yPercent: 55 },
        { xPercent: 45, yPercent: 55 },
      ];

      outerTiles.forEach((tile, idx) => {
        if (!tile) return;
        tl.to(
          tile,
          {
            xPercent: vectors[idx].xPercent,
            yPercent: vectors[idx].yPercent,
            scale: 0.92,
            opacity: 0,
            ease: 'power2.inOut',
            duration: 0.85,
          },
          0,
        );
      });

      if (caption) {
        tl.fromTo(
          caption,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, ease: 'power2.out', duration: 0.45 },
          0.45,
        );
      }
    }, stage);

    const onResize = () => {
      if (ScrollTrigger.getAll().length === 0) setInitialClip();
      else ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize);
    window.dispatchEvent(new Event('hanthana:layout-settled'));

    return () => {
      window.removeEventListener('resize', onResize);
      ctx.revert();
    };
  }, [images]);

  const focal = resolved[0];

  return (
    <div className="mt-12">
      {/* Desktop: Smooth GPU-Accelerated Scroll-Scrubbed Bento Camera-Zoom */}
      <div
        ref={stageRef}
        className="relative hidden overflow-hidden rounded-[22px] lg:block"
      >
        <div ref={gridRef} className="han-bento-grid">
          {/* Exact grid placeholder slot for focal tile #0 */}
          <div
            ref={slotRef}
            aria-hidden="true"
            className="han-bento-tile han-bento-tile--0 pointer-events-none opacity-0"
          />

          {/* Outer 4 surrounding bento tiles */}
          {resolved.slice(1).map((img, idx) => (
            <div
              key={`${img.url}-${idx + 1}`}
              className={`han-bento-tile han-bento-tile--${idx + 1}`}
            >
              <img
                src={img.url}
                alt={img.alt}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>

        {/* Full-bleed focal layer clipped to slot #0 initially, expanding smoothly to 100% */}
        <div
          ref={focalLayerRef}
          className="han-bento-focal-layer absolute inset-0 z-10 overflow-hidden will-change-[clip-path]"
        >
          <img
            ref={focalImgRef}
            src={focal.url}
            alt={focal.alt}
            className="h-full w-full object-cover will-change-transform"
          />
          {focal.caption && (
            <div
              ref={captionRef}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B2B22]/80 via-[#1B2B22]/25 to-transparent px-7 py-6 opacity-0"
            >
              <p className="text-[11px] font-semibold tracking-widest text-[var(--accent-on-dark)] uppercase">
                2,500 ft · Hanthana Ridge
              </p>
              <p className="font-display mt-0.5 text-2xl text-[var(--surface-canvas)]">
                {focal.caption}
              </p>
            </div>
          )}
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
