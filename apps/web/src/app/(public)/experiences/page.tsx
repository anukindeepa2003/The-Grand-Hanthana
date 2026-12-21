import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, MapPin } from 'lucide-react';
import {
  getAttractions,
  getBootstrap,
  getCmsPage,
  getExperiences,
  resolveSection,
} from '@/lib/api';

const NUMBER_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
];

const CIRCLE_FALLBACKS = [
  '/images/seed/outside-terrace.webp',
  '/images/seed/hanthana-tea-harvest.webp',
  '/images/seed/hanthana-valley-sunrise.webp',
  '/images/seed/about-hero.webp',
  '/images/seed/kandy-temple.webp',
];

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('experiences')]);
  return {
    title: page?.metaTitle || `Experiences & Facilities | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function ExperiencesPage() {
  const [bootstrap, page, experiences, attractions] = await Promise.all([
    getBootstrap(),
    getCmsPage('experiences'),
    getExperiences(),
    getAttractions(),
  ]);

  const hero = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    subtitle?: string;
    ctaLabel?: string;
    ctaHref?: string;
    imageUrl?: string;
    imageAlt?: string;
  }>(page, 'hero');

  const preFooter = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    description?: string;
    primaryCtaLabel?: string;
    primaryCtaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
  }>(page, 'pre_footer');

  const countLabel =
    NUMBER_WORDS[experiences.length] || String(experiences.length || 5);

  const circlePhotos = Array.from({ length: 5 }, (_, idx) => {
    const exp = experiences[idx];
    return {
      src: exp?.heroImage?.storagePath || CIRCLE_FALLBACKS[idx],
      alt: exp?.heroImage?.altText || exp?.title || 'Hanthana highland experience',
      href: exp ? `/experiences/${exp.slug}` : '/experiences',
    };
  });

  return (
    <div>
      {/* 1. Full-Bleed Centered Atmospheric Hero (Admin-editable via Website -> Experiences -> Hero) */}
      <section
        className="relative flex min-h-[76vh] items-center justify-center overflow-hidden pt-28 pb-20 text-center text-[var(--surface-canvas)] sm:min-h-[82vh]"
        style={{
          backgroundImage: `linear-gradient(rgba(27,43,34,0.46), rgba(27,43,34,0.68)), url(${hero?.imageUrl || '/images/seed/experiences-hero.webp'})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="container-narrow han-blur-stagger relative z-10 space-y-5">
          <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">
            {hero?.eyebrow || 'Experiences'}
          </p>
          <h1 className="han-word-reveal text-display-xl mx-auto max-w-4xl leading-[0.95]">
            {hero?.headlinePrimary || 'Something to discover,'}
            <br />
            <span className="text-[var(--surface-canvas)]/90">
              {hero?.headlineMuted || 'if you want to'}
            </span>
          </h1>
          <p className="han-blur-item mx-auto max-w-xl text-sm leading-relaxed text-[var(--surface-canvas)]/85 sm:text-base">
            {hero?.subtitle ||
              'Small, personal outings led by locals who know Hanthana and Kandy, arranged directly by our house.'}
          </p>
          <div className="han-blur-item pt-3">
            <Link
              href={hero?.ctaHref || '/contact'}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] shadow-md transition hover:bg-[var(--accent-primary-hover)]"
            >
              {hero?.ctaLabel || 'Ask about an experience'}
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Split Editorial Header + Spacious 3-Column Numbered Experience Rows (Live from Admin) */}
      <section className="container-wide py-20 sm:py-28">
        <div className="grid gap-8 pb-14 lg:grid-cols-12 lg:items-end">
          <div className="han-blur-stagger space-y-3 lg:col-span-7">
            <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">
              At {bootstrap.settings.propertyName}
            </p>
            <h2 className="han-word-reveal text-display-h1">
              {countLabel} ways{' '}
              <span className="text-[var(--ink-muted)]">to spend a day</span>
            </h2>
          </div>
          <p className="han-blur-in max-w-md text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base lg:col-span-5 lg:justify-self-end">
            Each is unhurried, guided by people who know the hills and heritage of Kandy, and
            arranged directly through our front desk.
          </p>
        </div>

        <div className="han-stagger divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {experiences.map((exp, idx) => {
            const expImg = exp.heroImage?.storagePath || '/images/seed/experiences-hero.webp';
            return (
              <Link
                key={exp.id}
                href={`/experiences/${exp.slug}`}
                className="group grid gap-6 py-10 transition-colors duration-300 hover:bg-[var(--surface-raised)]/55 md:grid-cols-12 md:items-center md:gap-8 sm:py-12"
              >
                {/* Col 1: Index stacked over large editorial title */}
                <div className="space-y-2 md:col-span-4">
                  <span className="block font-body text-xs font-semibold tracking-widest text-[var(--accent-primary)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-3xl leading-[1.08] font-normal text-[var(--surface-inverse)] transition-colors group-hover:text-[var(--accent-primary)] sm:text-[2.1rem]">
                    {exp.title}
                  </h3>
                  <p className="pt-1 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {exp.category}
                    {exp.durationLabel ? ` · ${exp.durationLabel}` : ''}
                  </p>
                </div>

                {/* Col 2: Calm editorial description + price note */}
                <div className="space-y-3 md:col-span-4">
                  <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-[0.95rem]">
                    {exp.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {exp.priceNote && (
                      <span className="font-medium text-[var(--surface-inverse)]">
                        {exp.priceNote}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] transition-transform group-hover:translate-x-1">
                      Read more <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>

                {/* Col 3: Large crisp rounded landscape photograph */}
                <div className="han-image-reveal h-56 overflow-hidden rounded-[16px] sm:h-60 md:col-span-4">
                  <img
                    src={expImg}
                    alt={exp.heroImage?.altText || exp.title}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Dark "Beyond the Sanctuary — Nearby Kandy Landmarks" (Live from Admin Attractions) */}
      {attractions.length > 0 && (
        <section className="bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)] sm:py-24">
          <div className="container-wide">
            <p className="han-blur-in text-eyebrow text-[var(--accent-on-dark)]">
              Beyond the Sanctuary
            </p>
            <h2 className="han-word-reveal text-display-h2 mt-3">
              Nearby Kandy landmarks{' '}
              <span className="text-[var(--ink-inverse-muted)]">within minutes</span>
            </h2>
            <div className="han-stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {attractions.map((att, idx) => (
                <div
                  key={att.id}
                  className="group overflow-hidden rounded-[16px] border border-white/15 bg-white/5 transition hover:border-[var(--accent-on-dark)]/50"
                >
                  {att.image?.storagePath && (
                    <div className="han-image-reveal h-40 overflow-hidden">
                      <img
                        src={att.image.storagePath}
                        alt={att.image.altText || att.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between text-xs text-[var(--accent-on-dark)]">
                      <span className="font-semibold">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {att.distanceKm} km
                      </span>
                    </div>
                    <h3 className="font-display mt-2.5 text-xl font-normal">{att.name}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ink-inverse-muted)]">
                      {att.description}
                    </p>
                    {att.driveTimeLabel && (
                      <p className="mt-3.5 inline-flex items-center gap-1.5 text-[11px] text-[var(--accent-on-dark)] uppercase">
                        <Compass className="h-3.5 w-3.5" /> {att.driveTimeLabel}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. 5-Circle Photo Strip + Centered "Plan your days before you arrive." Pre-Footer CTA */}
      <section className="py-24 sm:py-32">
        <div className="container-narrow space-y-8 text-center">
          {/* 5 Circular Experience Thumbnails */}
          <div className="han-stagger flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
            {circlePhotos.map((item, idx) => (
              <Link
                key={`${item.src}-${idx}`}
                href={item.href}
                className="group relative h-20 w-20 overflow-hidden rounded-full border border-[var(--border-subtle)] shadow-sm transition-transform duration-300 hover:-translate-y-1.5 sm:h-28 sm:w-28"
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                />
              </Link>
            ))}
          </div>

          <div className="han-blur-stagger space-y-4 pt-2">
            <h2 className="han-word-reveal text-display-h1 leading-[1.02]">
              {preFooter?.headlinePrimary || 'Plan your days'}
              <br />
              <span className="text-[var(--surface-inverse)]">
                {preFooter?.headlineMuted || 'before you arrive.'}
              </span>
            </h2>
            <p className="han-blur-item mx-auto max-w-lg text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
              {preFooter?.description ||
                'Tell us which hikes, Ceylon tea tastings, or Kandy outings interest you and when you are staying, and our house team will arrange times that fit.'}
            </p>
            <div className="han-blur-item flex flex-wrap items-center justify-center gap-6 pt-3">
              <Link
                href={preFooter?.primaryCtaHref || '/contact'}
                className="rounded-full bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
              >
                {preFooter?.primaryCtaLabel || 'Ask about an experience'}
              </Link>
              <Link
                href={preFooter?.secondaryCtaHref || '/book'}
                className="link-editorial text-sm text-[var(--surface-inverse)]"
              >
                {preFooter?.secondaryCtaLabel || 'Check availability'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
