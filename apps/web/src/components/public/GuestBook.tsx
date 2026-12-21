'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { PublicTestimonial } from '@/lib/types';

export function GuestBook({ testimonials }: { testimonials: PublicTestimonial[] }) {
  const [active, setActive] = useState(0);

  if (testimonials.length === 0) return null;
  const current = testimonials[active] ?? testimonials[0];

  return (
    <section className="bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)] sm:py-28">
      <div className="container-wide grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-4 lg:col-span-4">
          <p className="text-eyebrow text-[var(--accent-on-dark)]">Guest Book</p>
          <h2 className="text-display-h2">
            Words from{' '}
            <span className="text-[var(--ink-inverse-muted)]">our guests</span>
          </h2>
          <div className="flex items-center gap-3 pt-4">
            {testimonials.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Read review by ${t.guestName}`}
                className={`flex h-12 w-12 items-center justify-center rounded-full border font-display text-sm transition ${
                  idx === active
                    ? 'scale-110 border-[var(--accent-on-dark)] bg-[var(--accent-primary)] text-[var(--surface-canvas)]'
                    : 'border-white/20 bg-white/5 text-[var(--ink-inverse-muted)] hover:border-white/40'
                }`}
              >
                {t.guestName.slice(0, 2).toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-8">
          <div className="flex items-center gap-1 text-[var(--accent-on-dark)]">
            {Array.from({ length: current.rating }).map((_, i) => (
              <Star key={i} className="h-4 w-4 fill-current" />
            ))}
          </div>
          <blockquote className="font-display text-2xl leading-snug font-normal sm:text-3xl lg:text-4xl">
            &ldquo;{current.quote}&rdquo;
          </blockquote>
          <div className="flex items-center justify-between border-t border-white/15 pt-5">
            <div>
              <p className="font-semibold text-[var(--surface-canvas)]">{current.guestName}</p>
              <p className="text-xs text-[var(--ink-inverse-muted)]">
                {current.originCountry} · {current.roomLabel} · via {current.sourceLabel}
              </p>
            </div>
            {testimonials.length > 1 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActive((i) => (i - 1 + testimonials.length) % testimonials.length)
                  }
                  aria-label="Previous testimonial"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 transition hover:border-[var(--accent-on-dark)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActive((i) => (i + 1) % testimonials.length)}
                  aria-label="Next testimonial"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 transition hover:border-[var(--accent-on-dark)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
