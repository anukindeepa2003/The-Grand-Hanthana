import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, MapPin } from 'lucide-react';
import {
  getBootstrap,
  getCmsPage,
  getFaqs,
  getRooms,
  getTestimonials,
  resolveSection,
} from '@/lib/api';
import { buildFaqJsonLd, buildHotelJsonLd } from '@/lib/seo';
import { Reveal } from '@/components/ui/Reveal';
import { HeroQuickBar } from '@/components/public/HeroQuickBar';
import { RoomsStack } from '@/components/public/RoomsStack';
import { DayTimeline } from '@/components/public/DayTimeline';
import { GuestBook } from '@/components/public/GuestBook';
import { FaqAccordion } from '@/components/public/FaqAccordion';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('home')]);
  return {
    title: page?.metaTitle || bootstrap.settings.defaultMetaTitle,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function HomePage() {
  const [bootstrap, page, rooms, testimonials, faqs] = await Promise.all([
    getBootstrap(),
    getCmsPage('home'),
    getRooms(),
    getTestimonials(),
    getFaqs('HOME'),
  ]);

  const { settings } = bootstrap;
  const hero = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    lead?: string;
    subtitle?: string;
    primaryCtaLabel?: string;
    ctaLabel?: string;
    secondaryCtaLabel?: string;
    heroImageUrl?: string;
    imageUrl?: string;
    imageAlt?: string;
  }>(page, 'hero');

  const outside = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    highlights?: Array<{ title: string; description: string }>;
    images?: Array<{ url: string; alt: string }>;
  }>(page, 'outside_bento');

  const dining = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    lead?: string;
    body?: string;
    imageUrl?: string;
    imageAlt?: string;
    secondaryImageUrl?: string;
    secondaryImageAlt?: string;
    menuHighlights?: Array<{ title: string; subtitle: string; note?: string }>;
  }>(page, 'dining');

  const dayTimeline = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    backgroundImageUrl?: string;
    entries?: Array<{ time?: string; timeLabel?: string; title: string; description: string }>;
  }>(page, 'day_timeline');

  const heritage = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    body?: string;
    ctaLabel?: string;
    primaryImageUrl?: string;
    primaryImageAlt?: string;
    secondaryImageUrl?: string;
    secondaryImageAlt?: string;
    images?: Array<{ url: string; alt: string }>;
  }>(page, 'heritage_story');

  const arrival = resolveSection<{
    eyebrow?: string;
    headlinePrimary?: string;
    headlineMuted?: string;
    body?: string;
    description?: string;
    imageUrl?: string;
  }>(page, 'arrival');

  const preFooter = resolveSection<{
    headlinePrimary?: string;
    headlineMuted?: string;
    body?: string;
    description?: string;
    primaryImageUrl?: string;
    insetImageUrl?: string;
  }>(page, 'pre_footer');

  const hotelJsonLd = buildHotelJsonLd(settings);
  const faqJsonLd = faqs.length > 0 ? buildFaqJsonLd(faqs) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(hotelJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      {/* 1. Asymmetric 50/50 Editorial Hero (Atheria signature) */}
      <section className="relative pt-24 lg:pt-0">
        <div className="grid min-h-[820px] lg:grid-cols-12">
          <div className="flex flex-col justify-center px-[var(--side-pad)] py-12 lg:col-span-6 lg:pt-32 lg:pr-12 lg:pb-16">
            <p className="text-eyebrow text-[var(--accent-primary)]">
              {hero?.eyebrow || `Hanthana Mountain · ${settings.elevationLabel}`}
            </p>
            <h1 className="text-display-xl mt-4">
              {hero?.headlinePrimary || 'Above the mist,'}{' '}
              <span className="text-[var(--ink-muted)]">
                {hero?.headlineMuted || 'tea hills and Kandy below'}
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              {hero?.lead ||
                hero?.subtitle ||
                'A serene six-room mountain sanctuary perched along Dunumadalawa Road—where cool highland air, Ceylon tea rituals, and unhurried Sri Lankan hospitality meet.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Link
                href="/book"
                className="rounded-full bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
              >
                {hero?.primaryCtaLabel || hero?.ctaLabel || 'Check availability'}
              </Link>
              <Link href="/accommodation" className="link-editorial">
                {hero?.secondaryCtaLabel || 'See the rooms'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <HeroQuickBar timezone={settings.timezone} />
          </div>

          <div className="relative min-h-[380px] overflow-hidden lg:col-span-6 lg:rounded-bl-[32px]">
            <img
              src={hero?.heroImageUrl || hero?.imageUrl || '/images/seed/hero-hanthana.webp'}
              alt={hero?.imageAlt || `${settings.propertyName} mountain sanctuary`}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 2. Sticky Overlapping Rooms Stack */}
      <RoomsStack rooms={rooms} />

      {/* 3. Deep Tea-Canopy Outside Bento Chapter */}
      <section className="bg-[var(--surface-inverse)] py-20 text-[var(--surface-canvas)] sm:py-28">
        <div className="container-wide">
          <Reveal>
            <p className="text-eyebrow text-[var(--accent-on-dark)]">
              {outside?.eyebrow || 'Outside the Sanctuary'}
            </p>
            <h2 className="text-display-h2 mt-3 max-w-3xl">
              {outside?.headlinePrimary || 'Mist, canopy,'}{' '}
              <span className="text-[var(--ink-inverse-muted)]">
                {outside?.headlineMuted || 'and the seven peaks of Hanthana'}
              </span>
            </h2>

            <div className="mt-12 grid gap-8 border-t border-white/15 pt-10 md:grid-cols-3">
              {(
                outside?.highlights || [
                  {
                    title: 'Panoramic Ridge Deck',
                    description:
                      'Watch morning clouds roll across Kandy valley with freshly brewed single-estate Ceylon tea.',
                  },
                  {
                    title: 'Dunumadalawa Cloud Forest',
                    description:
                      'Five hundred meters from ancient rainforest trails alive with highland birdsong.',
                  },
                  {
                    title: '15 Minutes to Kandy',
                    description:
                      'Close enough for the Temple of the Sacred Tooth Relic, far enough for complete silence.',
                  },
                ]
              ).map((item) => (
                <div key={item.title} className="space-y-2">
                  <h3 className="font-display text-2xl font-normal">{item.title}</h3>
                  <p className="text-sm text-[var(--ink-inverse-muted)]">{item.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-12">
              <div className="overflow-hidden rounded-[16px] md:col-span-5">
                <img
                  src={outside?.images?.[0]?.url || '/images/seed/outside-canopy.webp'}
                  alt={outside?.images?.[0]?.alt || 'Hanthana forest canopy'}
                  className="h-80 w-full object-cover md:h-[460px]"
                />
              </div>
              <div className="grid gap-4 md:col-span-7 md:grid-rows-2">
                <div className="overflow-hidden rounded-[16px]">
                  <img
                    src={outside?.images?.[1]?.url || '/images/seed/outside-terrace.webp'}
                    alt={outside?.images?.[1]?.alt || 'Sanctuary mountain terrace'}
                    className="h-56 w-full object-cover md:h-[222px]"
                  />
                </div>
                <div className="overflow-hidden rounded-[16px]">
                  <img
                    src={outside?.images?.[2]?.url || '/images/seed/outside-ridge.webp'}
                    alt={outside?.images?.[2]?.alt || 'Hanthana mountain peaks'}
                    className="h-56 w-full object-cover md:h-[222px]"
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4. Dining & Ceylon Tea Table */}
      <section className="py-20 sm:py-28">
        <div className="container-wide grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="relative lg:col-span-5">
            <div className="overflow-hidden rounded-[16px]">
              <img
                src={dining?.imageUrl || '/images/seed/dining-table.webp'}
                alt={dining?.imageAlt || 'Candlelit terrace dining at The Grand Hanthana'}
                className="h-[420px] w-full object-cover sm:h-[500px]"
              />
            </div>
            <img
              src={dining?.secondaryImageUrl || '/images/seed/dining-tea.webp'}
              alt={dining?.secondaryImageAlt || 'Single-estate Ceylon tea harvest in Hanthana'}
              className="absolute right-4 -bottom-6 hidden h-36 w-48 rounded-[14px] border-4 border-[var(--surface-canvas)] object-cover shadow-lg sm:block"
            />
          </div>
          <div className="space-y-6 lg:col-span-7 lg:pl-8">
            <p className="text-eyebrow text-[var(--accent-primary)]">
              {dining?.eyebrow || 'The Table'}
            </p>
            <h2 className="text-display-h2">
              {dining?.headlinePrimary || 'Ceylon tea at dawn,'}{' '}
              <span className="text-[var(--ink-muted)]">
                {dining?.headlineMuted || 'Kandyan dining by candlelight'}
              </span>
            </h2>
            <p className="text-base text-[var(--ink-muted)]">
              {dining?.body ||
                'Every morning begins with complimentary Sri Lankan or Continental breakfast overlooking the hills. Evenings unfold with slow-cooked hill-country curries, fresh garden produce, and private terrace dining.'}
            </p>
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {(
                dining?.menuHighlights || [
                  {
                    title: 'Morning Sanctuary Breakfast',
                    subtitle: 'Kiribath, string hoppers, highland fruit & estate tea',
                  },
                  {
                    title: 'Artisanal Ceylon Tea Ritual',
                    subtitle: 'Hand-picked loose-leaf tastings on the panoramic deck',
                  },
                  {
                    title: 'Private Terrace Dinner',
                    subtitle: 'Half-board & full-board Kandyan spice menus prepared to order',
                  },
                ]
              ).map((m) => (
                <div key={m.title} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <h3 className="font-display text-xl font-normal">{m.title}</h3>
                    <p className="text-xs text-[var(--ink-muted)]">{m.subtitle}</p>
                  </div>
                  <Link href="/experiences" className="link-editorial text-xs">
                    Explore
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. A Day at Hanthana Timeline */}
      <DayTimeline
        eyebrow={dayTimeline?.eyebrow}
        headlinePrimary={dayTimeline?.headlinePrimary}
        headlineMuted={dayTimeline?.headlineMuted}
        backgroundImage={dayTimeline?.backgroundImageUrl}
        entries={
          dayTimeline?.entries || [
            {
              time: '06:30',
              title: 'Mist over the ridge',
              description:
                'Wake to cool mountain air and hot bed tea served on your private balcony.',
            },
            {
              time: '08:00',
              title: 'Highland breakfast',
              description:
                'Fresh hoppers, seasonal fruit, and single-origin Hanthana tea on the veranda.',
            },
            {
              time: '10:30',
              title: 'Trails & sacred Kandy',
              description:
                'Hike Dunumadalawa forest reserve or visit the Temple of the Sacred Tooth Relic.',
            },
            {
              time: '16:30',
              title: 'Golden hour tea bar',
              description:
                'Return before dusk for warm spiced scones as fog drifts through the valley.',
            },
            {
              time: '19:30',
              title: 'Dinner under the stars',
              description:
                'Candlelit Kandyan and contemporary dishes with unhurried personal service.',
            },
          ]
        }
      />

      {/* 6. Our Heritage Story */}
      <section className="py-20 sm:py-28">
        <div className="container-narrow text-center">
          <p className="text-eyebrow inline-block rounded-full bg-[var(--surface-tint)] px-4 py-1.5 text-[var(--surface-inverse)]">
            {heritage?.eyebrow || 'Our Story'}
          </p>
          <h2 className="text-display-h2 mt-5">
            {heritage?.headlinePrimary || 'A quiet mountain house,'}{' '}
            <span className="text-[var(--ink-muted)]">
              {heritage?.headlineMuted || 'built for unhurried stays'}
            </span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-base text-[var(--ink-muted)]">
            {heritage?.body ||
              'Set along Dunumadalawa Road at 2,500 feet above sea level, The Grand Hanthana was crafted to honor Kandy’s hill-country heritage while giving guests genuine privacy, warm timber interiors, and effortless modern comfort.'}
          </p>
          <div className="mt-7">
            <Link href="/about" className="link-editorial">
              {heritage?.ctaLabel || 'The story of the house'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            <div className="overflow-hidden rounded-[16px] border-4 border-[var(--surface-raised)] shadow-md">
              <img
                src={
                  heritage?.images?.[0]?.url ||
                  heritage?.primaryImageUrl ||
                  '/images/seed/heritage-main.webp'
                }
                alt={heritage?.images?.[0]?.alt || heritage?.primaryImageAlt || 'Hanthana sanctuary architecture'}
                className="h-72 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-[16px] border-4 border-[var(--surface-raised)] shadow-md sm:translate-y-4">
              <img
                src={
                  heritage?.images?.[1]?.url ||
                  heritage?.secondaryImageUrl ||
                  '/images/seed/heritage-detail.webp'
                }
                alt={heritage?.images?.[1]?.alt || heritage?.secondaryImageAlt || 'Misty Hanthana Ceylon tea slopes'}
                className="h-72 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. Dark Guest Book Testimonials */}
      <GuestBook testimonials={testimonials} />

      {/* 8. FAQ & Arrival */}
      <section className="py-20 sm:py-28">
        <div className="container-wide space-y-24">
          {faqs.length > 0 && (
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 lg:sticky lg:top-28 lg:col-span-5">
                <p className="text-eyebrow text-[var(--accent-primary)]">Before You Book</p>
                <h2 className="text-display-h2">
                  Questions{' '}
                  <span className="text-[var(--ink-muted)]">we are often asked</span>
                </h2>
              </div>
              <div className="lg:col-span-7">
                <FaqAccordion items={faqs} />
              </div>
            </div>
          )}

          <div className="grid gap-12 border-t border-[var(--border-subtle)] pt-16 lg:grid-cols-12 lg:items-center">
            <div className="overflow-hidden rounded-[16px] rounded-tr-[32px] lg:col-span-6">
              <img
                src={arrival?.imageUrl || '/images/seed/contact-hero.webp'}
                alt="Arriving at The Grand Hanthana"
                className="h-80 w-full object-cover sm:h-[400px]"
              />
            </div>
            <div className="space-y-5 lg:col-span-6 lg:pl-6">
              <p className="text-eyebrow text-[var(--accent-primary)]">
                {arrival?.eyebrow || 'Arrival'}
              </p>
              <h2 className="text-display-h2">
                {arrival?.headlinePrimary || 'Getting here,'}{' '}
                <span className="text-[var(--ink-muted)]">
                  {arrival?.headlineMuted || 'with ease'}
                </span>
              </h2>
              <p className="text-base text-[var(--ink-muted)]">
                {arrival?.body ||
                  arrival?.description ||
                  'Located 15 minutes from Kandy Railway Station and the Temple of the Sacred Tooth Relic. Private airport transfers from Bandaranaike International Airport (BIA) and Kandy pickups can be added directly during booking.'}
              </p>
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--surface-inverse)] uppercase">
                <MapPin className="h-4 w-4 text-[var(--accent-primary)]" />
                Check-in {settings.checkInTime} · Check-out {settings.checkOutTime} · Free 24/7 Parking
              </p>
              <div className="pt-2">
                <Link href="/contact" className="link-editorial">
                  Directions &amp; contact <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Pre-Footer CTA */}
      <section className="pb-20 sm:pb-24">
        <div className="container-wide grid gap-12 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
          <div className="relative lg:col-span-6">
            <img
              src={preFooter?.primaryImageUrl || '/images/seed/rooms-hero.webp'}
              alt="Sanctuary bedroom view"
              className="h-80 w-full rounded-[16px] object-cover"
            />
            <img
              src={preFooter?.insetImageUrl || '/images/seed/room-1.webp'}
              alt="Suite detail"
              className="absolute right-4 -bottom-4 hidden h-32 w-44 rounded-[12px] border-4 border-[var(--surface-canvas)] object-cover shadow-lg sm:block"
            />
          </div>
          <div className="space-y-5 lg:col-span-6 lg:pl-6">
            <h2 className="text-display-h2">
              {preFooter?.headlinePrimary || 'Find your room.'}{' '}
              <span className="text-[var(--ink-muted)]">
                {preFooter?.headlineMuted || 'Reserve direct.'}
              </span>
            </h2>
            <p className="text-base text-[var(--ink-muted)]">
              {preFooter?.body ||
                preFooter?.description ||
                `Book directly with ${settings.propertyName} for transparent Resident & International rates, a free ${settings.pendingHoldHours}-hour provisional hold, and zero OTA commission.`}
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/book"
                className="rounded-full bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
              >
                Check availability
              </Link>
              <Link
                href="/accommodation"
                className="rounded-full border border-[var(--surface-inverse)] px-7 py-3.5 text-sm font-semibold text-[var(--surface-inverse)] transition hover:bg-[var(--surface-inverse)] hover:text-[var(--surface-canvas)]"
              >
                See all rooms
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
