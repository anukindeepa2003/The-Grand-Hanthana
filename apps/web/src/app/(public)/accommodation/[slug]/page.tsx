import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { getBootstrap, getRoomBySlug, getRoomImageSrc } from '@/lib/api';
import { buildRoomJsonLd } from '@/lib/seo';
import { BentoGallery } from '@/components/public/BentoGallery';
import { RoomDetailRateBlock } from '@/components/public/RoomDetailRateBlock';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [bootstrap, data] = await Promise.all([getBootstrap(), getRoomBySlug(slug)]);
  if (!data) {
    return { title: `Room Not Found | ${bootstrap.settings.propertyName}` };
  }
  return {
    title: data.room.metaTitle || `${data.room.name} | ${bootstrap.settings.propertyName}`,
    description: data.room.metaDescription || data.room.shortDescription,
  };
}

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [bootstrap, data] = await Promise.all([getBootstrap(), getRoomBySlug(slug)]);
  if (!data) notFound();

  const { room, relatedRooms } = data;
  const { settings } = bootstrap;
  const roomJsonLd = buildRoomJsonLd(room, settings);

  const photos = [
    ...(room.featuredImage
      ? [{ src: room.featuredImage.storagePath, alt: room.featuredImage.altText || room.name }]
      : []),
    ...(room.galleryImages ?? []).map((img) => ({
      src: img.storagePath,
      alt: img.altText || room.name,
    })),
  ];

  const fallbackPhotos =
    photos.length >= 3
      ? photos
      : [
          { src: getRoomImageSrc(room, 0), alt: room.name },
          { src: '/images/seed/outside-terrace.webp', alt: `${room.name} mountain view` },
          { src: '/images/seed/dining-tea.webp', alt: 'Morning tea service' },
          { src: '/images/seed/outside-canopy.webp', alt: 'Hanthana forest canopy' },
          { src: '/images/seed/heritage-detail.webp', alt: 'Room craftsmanship' },
        ];

  return (
    <div className="pt-28 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(roomJsonLd) }}
      />

      <div className="container-wide space-y-12">
        {/* Editorial Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-subtle)] pb-8 md:flex-row md:items-end">
          <div className="space-y-3">
            <Link
              href="/accommodation"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase hover:text-[var(--surface-inverse)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Accommodation
            </Link>
            <p className="han-blur-in text-eyebrow text-[var(--accent-primary)]">
              A {room.badgeLabel} at {settings.propertyName}
            </p>
            <h1 className="han-word-reveal text-display-h1">{room.name}</h1>
          </div>
          <Link
            href={`/book?room=${room.slug}`}
            className="inline-flex items-center gap-2 self-start rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase transition hover:bg-[var(--accent-primary-hover)] md:self-end"
          >
            Check Availability <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* 5-Photo Bento Gallery */}
        <BentoGallery photos={fallbackPhotos} />

        {/* Narrative + Spec Table + Direct/OTA Rate Block */}
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="space-y-8 lg:col-span-7">
            <div className="space-y-4">
              <p className="text-eyebrow text-[var(--accent-primary)]">About the Room</p>
              <p className="text-lg leading-relaxed text-[var(--surface-inverse)]">
                {room.shortDescription}
              </p>
              <p className="text-base leading-relaxed text-[var(--ink-muted)]">
                {room.fullDescription}
              </p>
            </div>

            <dl className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-sm">
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">Room Size</dt>
                <dd className="font-semibold">{room.sizeSqm} m²</dd>
              </div>
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">Bed Configuration</dt>
                <dd className="font-semibold">{room.bedConfig}</dd>
              </div>
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">View</dt>
                <dd className="font-semibold">{room.viewLabel}</dd>
              </div>
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">Occupancy</dt>
                <dd className="font-semibold">
                  Up to {room.intlMaxGuests} guests (International) / {room.localMaxGuests} (SL Resident)
                </dd>
              </div>
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">Available Units</dt>
                <dd className="font-semibold">{room.activeUnitCount} physical unit(s)</dd>
              </div>
              <div className="flex justify-between py-3.5">
                <dt className="text-[var(--ink-muted)]">Check-in / Check-out</dt>
                <dd className="font-semibold">
                  {settings.checkInTime} / {settings.checkOutTime}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:sticky lg:top-28 lg:col-span-5">
            <RoomDetailRateBlock room={room} settings={settings} />
          </div>
        </div>

        {/* Soft-Sage "In the Room" Amenities Box (Atheria signature) */}
        <section className="rounded-[24px] bg-[var(--surface-tint)] p-8 sm:p-10">
          <div className="border-b border-[var(--border-subtle)] pb-5">
            <p className="text-eyebrow text-[var(--accent-primary)]">In the Room</p>
            <h2 className="font-display mt-2 text-3xl font-normal uppercase tracking-wide">
              Amenities &amp; Included Touches
            </h2>
          </div>

          <div className="han-stagger mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {(room.amenitiesJson ?? []).map((amenity) => (
              <div
                key={amenity.label}
                className="flex items-center gap-3 rounded-[14px] bg-[var(--surface-raised)] px-4 py-3.5 text-xs font-semibold tracking-wider text-[var(--surface-inverse)] uppercase"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span>{amenity.label}</span>
              </div>
            ))}
          </div>

          {(room.includedPerksJson ?? []).length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-6">
              {room.includedPerksJson.map((perk) => (
                <span
                  key={perk}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--surface-inverse)]"
                >
                  <Check className="h-3.5 w-3.5 text-[var(--status-available)]" />
                  {perk}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Related Rooms */}
        {relatedRooms.length > 0 && (
          <section className="space-y-6 pt-4">
            <h2 className="han-word-reveal text-display-h2">
              Other sanctuaries{' '}
              <span className="text-[var(--ink-muted)]">in the house</span>
            </h2>
            <div className="han-stagger grid gap-6 md:grid-cols-3">
              {relatedRooms.slice(0, 3).map((rel, idx) => (
                <Link
                  key={rel.id}
                  href={`/accommodation/${rel.slug}`}
                  className="group overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] transition hover:border-[var(--border-strong)]"
                >
                  <div className="h-52 overflow-hidden">
                    <img
                      src={getRoomImageSrc(rel, idx + 1)}
                      alt={rel.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-eyebrow text-[var(--accent-primary)]">{rel.badgeLabel}</p>
                    <h3 className="font-display mt-1 text-2xl font-normal">{rel.name}</h3>
                    <p className="mt-2 text-xs text-[var(--ink-muted)]">
                      {rel.sizeSqm} m² · {rel.bedConfig}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
