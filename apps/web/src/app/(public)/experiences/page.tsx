import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, MapPin } from 'lucide-react';
import { getAttractions, getBootstrap, getCmsPage, getExperiences } from '@/lib/api';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('experiences')]);
  return {
    title: page?.metaTitle || `Experiences & Facilities | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function ExperiencesPage() {
  const [experiences, attractions] = await Promise.all([
    getExperiences(),
    getAttractions(),
  ]);

  return (
    <div>
      <section
        className="relative flex min-h-[420px] items-end pt-32 pb-16 text-[var(--surface-canvas)]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(27,43,34,0.62), rgba(27,43,34,0.82)), url(/images/seed/experiences-hero.webp)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="container-wide han-blur-stagger space-y-4">
          <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">
            Experiences &amp; Facilities
          </p>
          <h1 className="han-word-reveal text-display-h1 max-w-3xl">
            Something to discover,{' '}
            <span className="text-[var(--ink-inverse-muted)]">if you wish to</span>
          </h1>
        </div>
      </section>

      {/* Numbered Editorial List (Atheria /experiences/ signature) */}
      <section className="container-wide py-20">
        <div className="han-stagger divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {experiences.map((exp, idx) => {
            const expImg = exp.heroImage?.storagePath || '/images/seed/experiences-hero.webp';
            return (
              <Link
                key={exp.id}
                href={`/experiences/${exp.slug}`}
                className="group grid gap-6 py-8 transition hover:bg-[var(--surface-raised)]/60 md:grid-cols-12 md:items-center md:px-4"
              >
                <span className="font-display text-3xl text-[var(--ink-muted)] md:col-span-1">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="overflow-hidden rounded-[14px] md:col-span-3">
                  <img
                    src={expImg}
                    alt={exp.heroImage?.altText || exp.title}
                    className="h-44 w-full object-cover transition duration-500 group-hover:scale-105 md:h-32"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-5">
                  <p className="text-eyebrow text-[var(--accent-primary)]">{exp.category}</p>
                  <h2 className="font-display text-3xl font-normal group-hover:text-[var(--accent-primary)]">
                    {exp.title}
                  </h2>
                  <p className="text-sm text-[var(--ink-muted)]">{exp.summary}</p>
                </div>
                <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                  <div className="text-xs text-[var(--ink-muted)] md:text-right">
                    {exp.durationLabel && <p className="font-semibold">{exp.durationLabel}</p>}
                    {exp.priceNote && <p>{exp.priceNote}</p>}
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] transition group-hover:bg-[var(--surface-inverse)] group-hover:text-[var(--surface-canvas)]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Nearby Kandy Attractions */}
      {attractions.length > 0 && (
        <section className="bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)]">
          <div className="container-wide">
            <p className="han-blur-in text-eyebrow text-[var(--accent-on-dark)]">Beyond the Sanctuary</p>
            <h2 className="han-word-reveal text-display-h2 mt-3">
              Nearby Kandy landmarks{' '}
              <span className="text-[var(--ink-inverse-muted)]">within minutes</span>
            </h2>
            <div className="han-stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {attractions.map((att, idx) => (
                <div
                  key={att.id}
                  className="overflow-hidden rounded-[16px] border border-white/15 bg-white/5"
                >
                  {att.image?.storagePath && (
                    <div className="h-40 overflow-hidden">
                      <img
                        src={att.image.storagePath}
                        alt={att.image.altText || att.name}
                        className="h-full w-full object-cover transition duration-500 hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="p-6">
                    <div className="flex items-center justify-between text-xs text-[var(--accent-on-dark)]">
                      <span className="font-semibold">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {att.distanceKm} km
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-2xl font-normal">{att.name}</h3>
                    <p className="mt-2 text-xs text-[var(--ink-inverse-muted)]">
                      {att.description}
                    </p>
                    {att.driveTimeLabel && (
                      <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-[var(--accent-on-dark)] uppercase">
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
    </div>
  );
}
