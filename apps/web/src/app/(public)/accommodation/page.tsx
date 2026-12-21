import React from 'react';
import type { Metadata } from 'next';
import {
  getBootstrap,
  getCmsPage,
  getRooms,
  getTestimonials,
  resolveSection,
} from '@/lib/api';
import { RoomsStack } from '@/components/public/RoomsStack';
import { RateTierSwitcher } from '@/components/public/RateTierSwitcher';
import {
  RoomsDayRhythm,
  type DayRhythmEntry,
} from '@/components/public/RoomsDayRhythm';
import { GuestBook } from '@/components/public/GuestBook';
import { RoomsPreFooterCta } from '@/components/public/RoomsPreFooterCta';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([
    getBootstrap(),
    getCmsPage('accommodation'),
  ]);
  return {
    title: page?.metaTitle || `Accommodation | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function AccommodationPage() {
  const [bootstrap, page, rooms, testimonials] = await Promise.all([
    getBootstrap(),
    getCmsPage('accommodation'),
    getRooms(),
    getTestimonials(),
  ]);

  const hero = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    subtitle?: string;
    imageUrl?: string;
    imageAlt?: string;
  }>(page, 'hero');

  const dayRhythm = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    entries?: DayRhythmEntry[];
  }>(page, 'day_timeline');

  const preFooter = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    description?: string;
    primaryCtaLabel?: string;
    primaryCtaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
    imageUrl?: string;
    imageAlt?: string;
  }>(page, 'pre_footer');

  return (
    <div>
      {/* 1. Dark Split Hero (Admin-editable via Accommodation -> Hero Banner) */}
      <section className="bg-[var(--surface-inverse)] pt-32 pb-20 text-[var(--surface-canvas)]">
        <div className="container-wide grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="han-blur-stagger space-y-5 lg:col-span-6">
            <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">
              {hero?.eyebrow || 'Accommodation'}
            </p>
            <h1 className="han-word-reveal text-display-h1">
              {hero?.headlinePrimary || 'Six mountain rooms,'}{' '}
              <span className="text-[var(--ink-inverse-muted)]">
                {hero?.headlineMuted || 'each with its own calm'}
              </span>
            </h1>
            <p className="han-blur-item max-w-lg text-base text-[var(--ink-inverse-muted)]">
              {hero?.subtitle ||
                'Explore our suites, doubles, and twin rooms in Hanthana. Switch between International (USD) and Sri Lankan Resident (LKR) rates anytime.'}
            </p>
            {bootstrap.settings.enableResidentTier && (
              <div className="han-blur-item pt-2">
                <RateTierSwitcher />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            <div className="han-image-reveal rounded-[16px]">
              <img
                src={hero?.imageUrl || '/images/seed/rooms-hero.webp'}
                alt={hero?.imageAlt || 'Suites at The Grand Hanthana'}
                className="h-64 w-full rounded-[16px] object-cover sm:h-72"
              />
            </div>
            <div className="han-image-reveal translate-y-4 rounded-[16px]">
              <img
                src="/images/seed/room-2.webp"
                alt="Mountain view bedroom"
                className="h-64 w-full rounded-[16px] object-cover sm:h-72"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live 6 Room Categories */}
      <RoomsStack
        rooms={rooms}
        eyebrow="The Collection"
        headlinePrimary="Choose your"
        headlineMuted="sanctuary"
        showAllLink={false}
      />

      {/* 3. Dark "A day here — Slow mornings, late evenings" Staggered 3-Photo Rhythm (Admin-editable) */}
      <RoomsDayRhythm
        eyebrow={dayRhythm?.eyebrow}
        headlinePrimary={dayRhythm?.headlinePrimary}
        headlineMuted={dayRhythm?.headlineMuted}
        entries={dayRhythm?.entries}
      />

      {/* 4. Dark Rounded "Guest book — What guests remember" Overlapping-Circle Carousel (Admin Testimonials) */}
      <GuestBook
        testimonials={testimonials}
        eyebrow="Guest book"
        headline="What guests remember"
      />

      {/* 5. Overlapping-Photo "Choose your room, then your dates." Pre-Footer CTA (Admin-editable) */}
      <RoomsPreFooterCta
        headlinePrimary={preFooter?.headlinePrimary}
        headlineMuted={preFooter?.headlineMuted}
        description={preFooter?.description}
        primaryCtaLabel={preFooter?.primaryCtaLabel}
        primaryCtaHref={preFooter?.primaryCtaHref}
        secondaryCtaLabel={preFooter?.secondaryCtaLabel}
        secondaryCtaHref={preFooter?.secondaryCtaHref}
        imageUrl={preFooter?.imageUrl}
        imageAlt={preFooter?.imageAlt}
      />
    </div>
  );
}
