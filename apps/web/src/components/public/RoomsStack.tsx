'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BedDouble, Maximize2, Users } from 'lucide-react';
import { useCurrency } from '@/lib/currency-context';
import { getRoomImageSrc } from '@/lib/api';
import type { PublicRoomCategory } from '@/lib/types';

interface RoomsStackProps {
  rooms: PublicRoomCategory[];
  eyebrow?: string;
  headlinePrimary?: string;
  headlineMuted?: string;
  intro?: string;
  showAllLink?: boolean;
}

export function RoomsStack({
  rooms,
  eyebrow = 'Stay',
  headlinePrimary = 'Rooms, suites',
  headlineMuted = 'and quiet mountain views',
  intro = 'Six individually tailored sanctuaries designed for unhurried mornings above the Kandy cloud forest.',
  showAllLink = true,
}: RoomsStackProps) {
  const { formatRoomRate } = useCurrency();

  return (
    <section className="py-20 sm:py-28">
      <div className="container-wide grid gap-12 lg:grid-cols-12 lg:items-start">
        {/* Sticky Left Column (Atheria signature) */}
        <div className="han-blur-stagger space-y-5 lg:sticky lg:top-28 lg:col-span-4">
          <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">{eyebrow}</p>
          <h2 className="han-word-reveal text-display-h2">
            {headlinePrimary}{' '}
            <span className="text-[var(--ink-muted)]">{headlineMuted}</span>
          </h2>
          <p className="han-blur-item text-base text-[var(--ink-muted)]">{intro}</p>
          {showAllLink && (
            <div className="han-blur-item pt-2">
              <Link href="/accommodation" className="link-editorial text-[var(--surface-inverse)]">
                All accommodation <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Right Overlapping Stack Cards */}
        <div className="space-y-6 lg:col-span-8">
          {rooms.map((room, idx) => {
            const rate = formatRoomRate(room.intlBaseRateUsd, room.localBaseRateLkr);
            const imgSrc = getRoomImageSrc(room, idx);

            return (
              <article
                key={room.id}
                className="group overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] shadow-xs transition hover:border-[var(--border-strong)] lg:sticky"
                style={{ top: `${7.5 + idx * 1.1}rem` }}
              >
                <div className="grid md:grid-cols-12">
                  {/* Left Metadata */}
                  <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 text-[11px] font-semibold tracking-wider text-[var(--surface-inverse)] uppercase">
                          {room.badgeLabel}
                        </span>
                        <span className="text-xs text-[var(--ink-muted)]">
                          {room.activeUnitCount}{' '}
                          {room.activeUnitCount === 1 ? 'unit' : 'units'}
                        </span>
                      </div>
                      <h3 className="text-display-h3 mt-4">{room.name}</h3>
                      <p className="mt-3 line-clamp-3 text-sm text-[var(--ink-muted)]">
                        {room.shortDescription}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs font-medium text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Maximize2 className="h-3.5 w-3.5" /> {room.sizeSqm} m²
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" /> Up to {room.intlMaxGuests} guests
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <BedDouble className="h-3.5 w-3.5" /> {room.bedConfig}
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 flex items-end justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                      <div>
                        <p className="text-xs text-[var(--ink-muted)]">From</p>
                        <p className="font-display text-2xl text-[var(--surface-inverse)]">
                          {rate.primary}
                          <span className="font-body text-xs text-[var(--ink-muted)]">
                            {' '}
                            / night
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/accommodation/${room.slug}`}
                          className="link-editorial text-xs"
                        >
                          Details
                        </Link>
                        <Link
                          href={`/book?room=${room.slug}`}
                          className="rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
                        >
                          Reserve
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Right Photo */}
                  <div className="han-image-reveal relative min-h-[240px] overflow-hidden bg-[var(--surface-inverse)] md:col-span-6">
                    <img
                      src={imgSrc}
                      alt={room.featuredImage?.altText || room.name}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
