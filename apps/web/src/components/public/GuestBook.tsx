'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { PublicTestimonial } from '@/lib/types';

const FALLBACK_CIRCLE_PHOTOS = [
  '/images/seed/room-1.webp',
  '/images/seed/room-2.webp',
  '/images/seed/room-5.webp',
  '/images/seed/outside-terrace.webp',
  '/images/seed/hero-hanthana.webp',
];

function getTestimonialPhoto(t: PublicTestimonial, idx: number): string {
  return (
    t.avatarMedia?.storagePath ||
    FALLBACK_CIRCLE_PHOTOS[idx % FALLBACK_CIRCLE_PHOTOS.length]
  );
}

export function GuestBook({
  testimonials,
  eyebrow = 'Guest book',
  headline = 'What guests remember',
}: {
  testimonials: PublicTestimonial[];
  eyebrow?: string;
  headline?: string;
}) {
  const [active, setActive] = useState(0);

  if (testimonials.length === 0) return null;

  const total = testimonials.length;
  const current = testimonials[active] ?? testimonials[0];
  const prevIdx = (active - 1 + total) % total;
  const nextIdx = (active + 1) % total;
  const farPrevIdx = (active - 2 + total) % total;
  const farNextIdx = (active + 2) % total;

  const goPrev = () => setActive((i) => (i - 1 + total) % total);
  const goNext = () => setActive((i) => (i + 1) % total);

  return (
    <section className="px-2.5 py-16 sm:px-4 sm:py-24">
      <div className="mx-auto max-w-[1520px] overflow-hidden rounded-[28px] bg-[var(--surface-inverse)] px-6 py-16 text-[var(--surface-canvas)] sm:px-12 sm:py-20 lg:px-16">
        {/* Centered Header */}
        <div className="han-blur-stagger mx-auto max-w-2xl space-y-3 text-center">
          <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">{eyebrow}</p>
          <h2 className="han-word-reveal text-display-h2">{headline}</h2>
        </div>

        {/* Overlapping Circular Showcase + Editorial Quote */}
        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left: Interactive Overlapping Circles */}
          <div className="relative mx-auto flex h-64 w-full max-w-[460px] items-center justify-center sm:h-80 lg:col-span-6">
            {/* Far-left subtle ambient circle */}
            {total >= 3 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 h-40 w-40 -translate-x-[145%] overflow-hidden rounded-full opacity-20 blur-[1px] transition-all duration-700 sm:h-48 sm:w-48"
              >
                <img
                  src={getTestimonialPhoto(testimonials[farPrevIdx], farPrevIdx)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Far-right subtle ambient circle */}
            {total >= 3 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 h-40 w-40 translate-x-[45%] overflow-hidden rounded-full opacity-20 blur-[1px] transition-all duration-700 sm:h-48 sm:w-48"
              >
                <img
                  src={getTestimonialPhoto(testimonials[farNextIdx], farNextIdx)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Previous overlapping circle (clickable) */}
            {total > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label={`Read previous review by ${testimonials[prevIdx].guestName}`}
                className="group absolute left-1/2 z-10 h-44 w-44 -translate-x-[102%] overflow-hidden rounded-full border border-white/15 opacity-55 shadow-lg transition-all duration-500 hover:opacity-85 sm:h-56 sm:w-56"
              >
                <img
                  src={getTestimonialPhoto(testimonials[prevIdx], prevIdx)}
                  alt={testimonials[prevIdx].roomLabel || testimonials[prevIdx].guestName}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </button>
            )}

            {/* Next overlapping circle (clickable) */}
            {total > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label={`Read next review by ${testimonials[nextIdx].guestName}`}
                className="group absolute left-1/2 z-10 h-44 w-44 translate-x-[2%] overflow-hidden rounded-full border border-white/15 opacity-55 shadow-lg transition-all duration-500 hover:opacity-85 sm:h-56 sm:w-56"
              >
                <img
                  src={getTestimonialPhoto(testimonials[nextIdx], nextIdx)}
                  alt={testimonials[nextIdx].roomLabel || testimonials[nextIdx].guestName}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </button>
            )}

            {/* Active Front Center Circle */}
            <div
              key={current.id}
              className="han-quote-enter relative z-20 h-56 w-56 overflow-hidden rounded-full border-2 border-[var(--accent-on-dark)]/80 bg-[var(--surface-inverse)] shadow-2xl ring-4 ring-[var(--surface-inverse)]/85 sm:h-72 sm:w-72"
            >
              <img
                src={getTestimonialPhoto(current, active)}
                alt={current.roomLabel || current.guestName}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Right: Editorial Quote + Guest Details + Arrows */}
          <div className="space-y-6 lg:col-span-6 lg:pl-4">
            <div className="flex items-center gap-1 text-[var(--accent-on-dark)]">
              {Array.from({ length: current.rating }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-current" />
              ))}
            </div>

            <div key={`quote-${current.id}`} className="han-quote-enter space-y-5">
              <blockquote className="font-display text-xl leading-relaxed font-normal text-[var(--surface-canvas)] sm:text-2xl lg:text-[1.75rem]">
                &ldquo;{current.quote}&rdquo;
              </blockquote>

              <div className="space-y-1">
                <p className="font-display text-3xl font-normal text-[var(--surface-canvas)] sm:text-4xl">
                  {current.guestName}
                </p>
                <p className="text-xs tracking-wide text-[var(--ink-inverse-muted)]">
                  {current.roomLabel ? `${current.roomLabel} · ` : ''}
                  {current.originCountry} · via {current.sourceLabel}
                </p>
              </div>
            </div>

            {total > 1 && (
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous testimonial"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:bg-white/10"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next testimonial"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-[var(--surface-canvas)] transition hover:border-[var(--accent-on-dark)] hover:bg-white/10"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="ml-2 text-xs font-medium tracking-widest text-[var(--ink-inverse-muted)]">
                  {String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
