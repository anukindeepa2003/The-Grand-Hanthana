'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';

/**
 * Module-scoped flag so the opening portal plays on every fresh visit or full
 * browser refresh of `/`, while skipping automatically during client-side
 * navigation back to Home from Rooms, Book, Contact, etc.
 */
let introPlayedThisLoad = false;

interface HomeIntroPreloaderProps {
  enabled?: boolean;
  heroImageUrl?: string;
  propertyName?: string;
  elevationLabel?: string;
}

export function HomeIntroPreloader({
  enabled = true,
  heroImageUrl = '/images/seed/hero-hanthana.webp',
  propertyName = 'The Grand Hanthana',
  elevationLabel = '2,500 FT',
}: HomeIntroPreloaderProps) {
  const maskId = useId().replace(/:/g, '');
  const [visible, setVisible] = useState<boolean>(() => enabled && !introPlayedThisLoad);
  const [percent, setPercent] = useState(0);
  const [lightStage, setLightStage] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const backdropImgRef = useRef<HTMLImageElement>(null);
  const veilRectRef = useRef<SVGRectElement>(null);
  const shape1Ref = useRef<SVGGElement>(null);
  const shape2Ref = useRef<SVGGElement>(null);
  const shape3Ref = useRef<SVGGElement>(null);
  const portalZoomRef = useRef<SVGGElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const dismissNow = () => {
    introPlayedThisLoad = true;
    tlRef.current?.kill();
    document.body.style.overflow = '';
    setVisible(false);
    window.dispatchEvent(new Event('hanthana:intro-complete'));
  };

  useEffect(() => {
    if (!visible) return;

    if (
      typeof window === 'undefined' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      dismissNow();
      return;
    }

    const root = rootRef.current;
    const veil = veilRectRef.current;
    const s1 = shape1Ref.current;
    const s2 = shape2Ref.current;
    const s3 = shape3Ref.current;
    const zoom = portalZoomRef.current;
    const img = backdropImgRef.current;
    const hud = hudRef.current;

    if (!root || !veil || !s1 || !s2 || !s3 || !zoom || !img) return;

    introPlayedThisLoad = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const progress = { value: 0 };

    const ctx = gsap.context(() => {
      // Initial states: Stage 1 (GH Serif Monogram) visible, Stages 2 & 3 hidden
      gsap.set(veil, { attr: { fill: '#1B2B22' } });
      gsap.set(s1, { opacity: 0, scale: 0.88, svgOrigin: '500 500' });
      gsap.set(s2, { opacity: 0, scale: 0.84, svgOrigin: '500 500' });
      gsap.set(s3, { opacity: 0, scale: 0.82, svgOrigin: '500 500' });
      gsap.set(zoom, { scale: 1, svgOrigin: '500 500' });
      gsap.set(img, { scale: 1.12 });

      const tl = gsap.timeline({
        onComplete: () => {
          document.body.style.overflow = prevOverflow;
          setVisible(false);
          window.dispatchEvent(new Event('hanthana:intro-complete'));
        },
      });
      tlRef.current = tl;

      // Subtle continuous breathing pull-back on live sunrise backdrop
      tl.to(img, { scale: 1.0, duration: 2.9, ease: 'power2.out' }, 0);

      // Continuous hairline progress 0% -> 100% over 2.05s
      tl.to(
        progress,
        {
          value: 100,
          duration: 2.05,
          ease: 'power1.inOut',
          onUpdate: () => setPercent(Math.round(progress.value)),
        },
        0.05,
      );

      // STAGE 1 (0% -> 34%): Deep Hanthana Forest (#1B2B22) + GH Monogram
      tl.to(s1, { opacity: 1, scale: 1, duration: 0.36, ease: 'power3.out' }, 0.06);
      tl.to(s1, { opacity: 0, scale: 1.08, duration: 0.22, ease: 'power2.in' }, 0.68);

      // STAGE 2 (34% -> 68%): Highland Moss (#3A4D40) + Hanthana Mountain Peaks
      tl.to(veil, { attr: { fill: '#3A4D40' }, duration: 0.3, ease: 'power2.inOut' }, 0.86);
      tl.to(s2, { opacity: 1, scale: 1, duration: 0.34, ease: 'power3.out' }, 0.92);
      tl.to(s2, { opacity: 0, scale: 1.08, duration: 0.22, ease: 'power2.in' }, 1.44);

      // STAGE 3 (68% -> 100%): Mist Sage (#E6ECE6) + Ceylon Tea-Leaf Sprig
      tl.call(() => setLightStage(true), undefined, 1.64);
      tl.to(veil, { attr: { fill: '#E6ECE6' }, duration: 0.3, ease: 'power2.inOut' }, 1.64);
      tl.to(s3, { opacity: 1, scale: 1, duration: 0.34, ease: 'power3.out' }, 1.7);

      // FINALE (100%): Fade HUD + Exponential Portal Fly-Through Zoom + Dissolve into Live Hero
      if (hud) {
        tl.to(hud, { opacity: 0, y: 12, duration: 0.24, ease: 'power2.in' }, 2.18);
      }
      tl.to(
        zoom,
        {
          scale: 28,
          duration: 0.85,
          ease: 'expo.inOut',
        },
        2.22,
      );
      tl.to(
        root,
        {
          opacity: 0,
          duration: 0.4,
          ease: 'power2.out',
        },
        2.74,
      );
    }, root);

    return () => {
      document.body.style.overflow = prevOverflow;
      ctx.revert();
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      aria-label="Opening sanctuary animation"
      className="fixed inset-0 z-[80] overflow-hidden bg-[#1B2B22]"
    >
      {/* Live Hanthana Sunrise Backdrop Seen Through the Portal Cutout */}
      <img
        ref={backdropImgRef}
        src={heroImageUrl}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover will-change-transform"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1B2B22]/15 via-transparent to-[#1B2B22]/25" />

      {/* Inverted SVG Mask Veil: white rect = opaque veil, black shapes = transparent portal */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x="-3000"
            y="-3000"
            width="7000"
            height="7000"
          >
            {/* Opaque veil everywhere */}
            <rect x="-3000" y="-3000" width="7000" height="7000" fill="white" />

            {/* Portal cutout container (scales to 22x during finale fly-through) */}
            <g ref={portalZoomRef}>
              {/* STAGE 1: Sculpted GH Serif Monogram + Highland Crest Bar */}
              <g ref={shape1Ref} fill="black" style={{ opacity: 0 }}>
                <rect x="438" y="292" width="124" height="16" rx="2" />
                <text
                  x="500"
                  y="602"
                  textAnchor="middle"
                  fontSize="355"
                  fontWeight="400"
                  letterSpacing="-14"
                  style={{
                    fontFamily: 'var(--font-display), "Noto Serif Display", Georgia, serif',
                  }}
                >
                  GH
                </text>
              </g>

              {/* STAGE 2: Hanthana Mountain Peaks & Misty Ridge Silhouette */}
              <g ref={shape2Ref} fill="black" style={{ opacity: 0 }}>
                <path d="M168 655 C215 545 275 420 342 352 C372 322 406 368 430 398 C456 322 478 250 506 218 C536 252 574 344 614 422 C636 394 662 356 692 346 C746 392 796 530 834 655 C740 698 625 718 500 718 C375 718 260 698 168 655 Z" />
                <circle cx="506" cy="170" r="24" />
              </g>

              {/* STAGE 3: Sculpted Ceylon Tea-Leaf Sprig Silhouette (solid center heart for clean fly-through) */}
              <g ref={shape3Ref} fill="black" style={{ opacity: 0 }}>
                {/* Central tea leaf heart covering (500,500) so zoom-through opens cleanly */}
                <path d="M462 560 C442 420 452 272 496 168 C548 258 576 398 548 552 C522 574 486 576 462 560 Z" />
                {/* Upper-right sweeping Ceylon tea leaf */}
                <path d="M554 532 C592 414 674 306 794 252 C776 382 706 492 574 562 C558 564 550 548 554 532 Z" />
                {/* Lower-right trailing leaf */}
                <path d="M540 606 C628 574 714 576 792 612 C716 690 612 726 518 690 C504 662 516 624 540 606 Z" />
                {/* Upper-left sweeping leaf */}
                <path d="M442 548 C350 470 282 370 246 266 C348 308 424 398 468 518 C468 538 456 548 442 548 Z" />
                {/* Lower-left tender leaf & stem base */}
                <path d="M466 592 C370 572 280 518 220 448 C258 560 338 648 450 676 C454 720 442 768 424 812 C454 824 484 814 498 784 C512 742 508 668 492 608 C484 596 476 594 466 592 Z" />
              </g>
            </g>
          </mask>
        </defs>

        <rect
          ref={veilRectRef}
          x="-3000"
          y="-3000"
          width="7000"
          height="7000"
          fill="#1B2B22"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Minimal Bottom HUD: Property Eyebrow + Hairline Progress + Skip */}
      <div
        ref={hudRef}
        className={`absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-4 px-6 pb-6 transition-colors duration-300 sm:px-10 sm:pb-8 ${
          lightStage ? 'text-[#1B2B22]' : 'text-[#FAF8F4]'
        }`}
      >
        <p className="text-[10px] font-semibold tracking-[0.22em] uppercase opacity-75 sm:text-[11px]">
          {propertyName} · {elevationLabel}
        </p>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`h-[1.5px] w-24 overflow-hidden rounded-full sm:w-36 ${
                lightStage ? 'bg-[#1B2B22]/20' : 'bg-white/20'
              }`}
            >
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${percent}%`,
                  backgroundColor: lightStage ? '#9A6F44' : '#C7A274',
                }}
              />
            </div>
            <span className="w-9 text-right font-mono text-[11px] font-medium tabular-nums opacity-80">
              {percent}%
            </span>
          </div>

          <button
            type="button"
            onClick={dismissNow}
            className={`rounded-full border px-3 py-1 text-[10px] font-semibold tracking-wider uppercase transition ${
              lightStage
                ? 'border-[#1B2B22]/25 hover:border-[#1B2B22] hover:bg-[#1B2B22] hover:text-[#FAF8F4]'
                : 'border-white/25 hover:border-[#C7A274] hover:text-[#C7A274]'
            }`}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
