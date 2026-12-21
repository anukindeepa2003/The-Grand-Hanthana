import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getBootstrap, getCmsPage, getTestimonials, resolveSection } from '@/lib/api';
import { GuestBook } from '@/components/public/GuestBook';
import { FloatingStoryStage } from '@/components/motion/FloatingStoryStage';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('about')]);
  return {
    title: page?.metaTitle || `About Us | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function AboutPage() {
  const [bootstrap, page, testimonials] = await Promise.all([
    getBootstrap(),
    getCmsPage('about'),
    getTestimonials(),
  ]);
  const { settings } = bootstrap;

  const hero = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    subtitle?: string;
    imageUrl?: string;
    imageAlt?: string;
  }>(page, 'hero');

  const story = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    body?: string;
    paragraphs?: string[];
    heroImageUrl?: string;
    storyImageUrl?: string;
    imageUrl?: string;
    imageAlt?: string;
    floatingImages?: Array<{ url: string; alt: string }>;
  }>(page, 'about_story');

  const values = resolveSection<{
    items?: Array<{ title: string; description: string }>;
    values?: Array<{ title: string; description: string }>;
  }>(page, 'about_values');

  const philosophyItems = values?.items || values?.values || [
    {
      title: 'Above the Clouds',
      description:
        'Positioned at 2,500 ft for crisp mountain mornings and unobstructed views.',
    },
    {
      title: 'Warm Kandyan Care',
      description:
        'Personal front-desk care, custom meals, and local guidance without intrusion.',
    },
    {
      title: 'Forest Stewardship',
      description:
        'Respecting the neighboring Dunumadalawa forest reserve and local growers.',
    },
    {
      title: 'Transparent Stays',
      description:
        'Clear Resident and International rates with direct booking and zero hidden fees.',
    },
  ];

  return (
    <div className="pt-28">
      <section className="container-wide pb-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="han-blur-stagger space-y-5 lg:col-span-6">
            <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">
              {hero?.eyebrow || story?.eyebrow || `About ${settings.propertyName}`}
            </p>
            <h1 className="han-word-reveal text-display-h1">
              {hero?.headlinePrimary || story?.headlinePrimary || 'A sanctuary above the clouds,'}{' '}
              <span className="text-[var(--ink-muted)]">
                {hero?.headlineMuted || story?.headlineMuted || 'rooted in Kandy’s hills'}
              </span>
            </h1>
            <p className="han-blur-item text-base leading-relaxed text-[var(--ink-muted)]">
              {hero?.subtitle ||
                story?.body ||
                `Nestled at ${settings.elevationLabel} along Dunumadalawa Road in Hanthana, ${settings.propertyName} was created as an intimate six-room retreat—offering mountain stillness, warm Sri Lankan hospitality, and direct access to both cloud-forest trails and the cultural heart of Kandy.`}
            </p>
            <div className="han-blur-item flex flex-wrap gap-5 pt-2">
              <Link
                href="/book"
                className="rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
              >
                Reserve your stay
              </Link>
              <Link href="/accommodation" className="link-editorial">
                Explore the rooms <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="han-image-reveal overflow-hidden rounded-[20px] lg:col-span-6">
            <img
              src={hero?.imageUrl || story?.heroImageUrl || '/images/seed/about-hero.webp'}
              alt={hero?.imageAlt || settings.propertyName}
              className="h-[420px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4-Card Floating Mouse-Parallax Story Stage (Atheria /hotel/ signature) */}
      <div className="border-t border-[var(--border-subtle)]">
        <FloatingStoryStage
          eyebrow={story?.eyebrow || 'Our Story'}
          headlinePrimary={story?.headlinePrimary || 'Born from a love'}
          headlineMuted={story?.headlineMuted || 'of Hanthana’s misty mornings.'}
          body={
            story?.paragraphs && story.paragraphs.length > 0
              ? story.paragraphs.join(' ')
              : story?.body ||
                `Opened along quiet Dunumadalawa Road in Hanthana, ${settings.propertyName} brings together warm Sri Lankan timber interiors, unhurried personal hosting, and panoramic vistas across Kandy's tea hills.`
          }
          images={story?.floatingImages}
        />
      </div>

      <section className="bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)]">
        <div className="container-wide">
          <p className="han-blur-in text-eyebrow text-[var(--accent-on-dark)]">Our Philosophy</p>
          <h2 className="han-word-reveal text-display-h2 mt-3">
            Quiet commitments{' '}
            <span className="text-[var(--ink-inverse-muted)]">to every guest</span>
          </h2>
          <div className="han-stagger mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {philosophyItems.map((v, idx) => (
              <div
                key={v.title}
                className="rounded-[16px] border border-white/15 bg-white/5 p-6"
              >
                <p className="text-eyebrow text-[var(--accent-on-dark)]">0{idx + 1}</p>
                <h3 className="font-display mt-3 text-2xl font-normal">{v.title}</h3>
                <p className="mt-2 text-sm text-[var(--ink-inverse-muted)]">{v.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <GuestBook testimonials={testimonials} />
    </div>
  );
}
