import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buildWhatsAppUrl } from '@hanthana/shared';
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  Check,
  Coffee,
  MapPin,
  MessageCircle,
  Mountain,
  Phone,
  ShieldCheck,
  Sparkles,
  Trees,
  Tv,
  Wifi,
  Wind,
} from 'lucide-react';
import {
  getAttractions,
  getBootstrap,
  getRoomBySlug,
  getRoomImageSrc,
} from '@/lib/api';
import { buildRoomJsonLd } from '@/lib/seo';
import { BentoGallery } from '@/components/public/BentoGallery';
import { RoomDetailRateBlock } from '@/components/public/RoomDetailRateBlock';
import { RoomEnquiryForm } from '@/components/public/RoomEnquiryForm';

function AmenityIcon({ iconKey }: { iconKey?: string }) {
  const cls = 'h-4 w-4 text-[var(--accent-primary)]';
  switch ((iconKey || '').toLowerCase()) {
    case 'bed':
      return <BedDouble className={cls} />;
    case 'mountain':
      return <Mountain className={cls} />;
    case 'trees':
      return <Trees className={cls} />;
    case 'wifi':
      return <Wifi className={cls} />;
    case 'coffee':
      return <Coffee className={cls} />;
    case 'wind':
      return <Wind className={cls} />;
    case 'bath':
      return <Bath className={cls} />;
    case 'tv':
      return <Tv className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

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
  const [bootstrap, data, attractions] = await Promise.all([
    getBootstrap(),
    getRoomBySlug(slug),
    getAttractions(),
  ]);
  if (!data) notFound();

  const { room, relatedRooms } = data;
  const { settings } = bootstrap;
  const roomJsonLd = buildRoomJsonLd(room, settings);
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.propertyName}! I have a question about the ${room.name}.`,
  );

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

  const specCells = [
    { label: 'Size', value: `${room.sizeSqm} m²` },
    {
      label: 'Starting Rate',
      value: `$${room.intlBaseRateUsd} · LKR ${room.localBaseRateLkr.toLocaleString('en-US')}`,
    },
    {
      label: 'Occupancy',
      value: `Up to ${Math.max(room.intlMaxGuests, room.localMaxGuests)} guests`,
    },
    { label: 'Bed Setup', value: room.bedConfig },
    { label: 'Outlook', value: room.viewLabel },
    {
      label: 'Inventory',
      value: `${room.activeUnitCount} physical unit${room.activeUnitCount !== 1 ? 's' : ''}`,
    },
    { label: 'Check-in', value: settings.checkInTime },
    { label: 'Check-out', value: settings.checkOutTime },
    { label: 'Direct Hold', value: `$0 today · ${settings.pendingHoldHours}h` },
  ];

  return (
    <div className="pt-28 pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(roomJsonLd) }}
      />

      <div className="container-wide space-y-12">
        {/* Compact Editorial Header */}
        <div className="flex flex-col justify-between gap-5 border-b border-[var(--border-subtle)] pb-7 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Link
              href="/accommodation"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase hover:text-[var(--surface-inverse)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Accommodation
            </Link>
            <p className="han-blur-in text-eyebrow text-[var(--accent-primary)]">
              {room.badgeLabel} · {settings.propertyName}
            </p>
            <h1 className="han-word-reveal text-display-h1">{room.name}</h1>
          </div>
          <Link
            href={`/book?room=${room.slug}`}
            className="inline-flex items-center gap-2 self-start rounded-full bg-[var(--accent-primary)] px-6 py-3 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase transition hover:bg-[var(--accent-primary-hover)] md:self-end"
          >
            Check Availability <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* 5-Photo Bento Gallery */}
        <BentoGallery photos={fallbackPhotos} />

        {/* About the Room + Compact 3-Column Spec Grid + Sticky Rate Card */}
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-7 lg:col-span-7">
            <div className="han-blur-stagger space-y-3.5">
              <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">
                About the Room
              </p>
              <p className="han-blur-item text-base leading-relaxed font-medium text-[var(--surface-inverse)] sm:text-lg">
                {room.shortDescription}
              </p>
              <p className="han-blur-item text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                {room.fullDescription}
              </p>
            </div>

            {/* Compact 3-Column Hairline Spec Grid */}
            <dl className="han-stagger grid grid-cols-2 border-y border-[var(--border-subtle)] sm:grid-cols-3">
              {specCells.map((cell, idx) => (
                <div
                  key={cell.label}
                  className={`border-[var(--border-subtle)] px-3 py-3.5 ${
                    idx >= 2 ? 'border-t' : ''
                  } ${idx >= 3 ? 'sm:border-t' : 'sm:border-t-0'} ${
                    idx % 2 === 1 ? 'border-l sm:border-l-0' : ''
                  } ${idx % 3 !== 0 ? 'sm:border-l' : ''}`}
                >
                  <dt className="text-[10px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                    {cell.label}
                  </dt>
                  <dd className="mt-1 text-xs font-semibold text-[var(--surface-inverse)] sm:text-sm">
                    {cell.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
            <RoomDetailRateBlock room={room} settings={settings} />
          </div>
        </div>

        {/* Compact Soft-Sage "In the Room" Amenities & Nearby Landmarks Panel */}
        <section className="rounded-[22px] bg-[var(--surface-tint)] p-6 sm:p-8">
          <div className="grid gap-7 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-4">
              <div>
                <p className="text-eyebrow text-[var(--accent-primary)]">In the Room</p>
                <h2 className="han-word-reveal font-display mt-1.5 text-2xl font-normal sm:text-3xl">
                  Thoughtful comforts,{' '}
                  <span className="text-[var(--ink-muted)]">quietly arranged</span>
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
                Prepared daily with fresh highland linen, single-estate Hanthana tea, and calm
                timber interiors.
              </p>

              {(room.includedPerksJson ?? []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {room.includedPerksJson.map((perk) => (
                    <span
                      key={perk}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-canvas)] px-3 py-1 text-[11px] font-medium text-[var(--surface-inverse)]"
                    >
                      <Check className="h-3 w-3 text-[var(--status-available)]" />
                      {perk}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="han-stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-8">
              {(room.amenitiesJson ?? []).map((amenity) => (
                <div
                  key={amenity.label}
                  className="flex flex-col justify-between gap-3 rounded-[14px] bg-[var(--surface-raised)] p-4 shadow-2xs transition hover:-translate-y-0.5"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-tint)]">
                    <AmenityIcon iconKey={amenity.iconKey} />
                  </span>
                  <span className="text-[11px] leading-snug font-semibold tracking-wider text-[var(--surface-inverse)] uppercase">
                    {amenity.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Nearby Landmarks Strip (Editable from Admin Attractions) */}
          {attractions.length > 0 && (
            <div className="mt-7 border-t border-[var(--border-subtle)] pt-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                  Nearby from the House
                </p>
                <Link
                  href="/experiences"
                  className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  All surroundings →
                </Link>
              </div>
              <div className="han-stagger grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {attractions.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)]/70 py-2 text-xs"
                  >
                    <span className="flex items-center gap-1.5 font-medium text-[var(--surface-inverse)]">
                      <MapPin className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                      <span className="truncate">{a.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">
                      {a.distanceKm} km · {a.driveTimeLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Compact Inline "Ask about this room" Enquiry Card */}
        <section className="grid gap-7 rounded-[22px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-5">
            <p className="text-eyebrow text-[var(--accent-primary)]">Direct House Desk</p>
            <h2 className="han-word-reveal font-display text-2xl font-normal sm:text-3xl">
              Ask about{' '}
              <span className="text-[var(--ink-muted)]">{room.name}</span>
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
              Need interconnecting rooms, baby cots, or custom meal timings? Write straight to our
              Hanthana reservations team.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`tel:${settings.phoneMobile.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--surface-inverse)] transition hover:border-[var(--accent-primary)]"
              >
                <Phone className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {settings.phoneMobile}
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-tint)] px-3.5 py-2 text-xs font-semibold text-[var(--surface-inverse)] transition hover:bg-[var(--accent-primary)] hover:text-[var(--surface-canvas)]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Desk
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <RoomEnquiryForm roomName={room.name} />
          </div>
        </section>

        {/* Related Rooms */}
        {relatedRooms.length > 0 && (
          <section className="space-y-5 pt-2">
            <h2 className="han-word-reveal text-display-h2">
              Other sanctuaries{' '}
              <span className="text-[var(--ink-muted)]">in the house</span>
            </h2>
            <div className="han-stagger grid gap-5 md:grid-cols-3">
              {relatedRooms.slice(0, 3).map((rel, idx) => (
                <Link
                  key={rel.id}
                  href={`/accommodation/${rel.slug}`}
                  className="group overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] transition hover:border-[var(--border-strong)]"
                >
                  <div className="han-image-reveal h-48 overflow-hidden">
                    <img
                      src={getRoomImageSrc(rel, idx + 1)}
                      alt={rel.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-eyebrow text-[var(--accent-primary)]">{rel.badgeLabel}</p>
                      <span className="text-xs font-semibold text-[var(--surface-inverse)]">
                        From ${rel.intlBaseRateUsd}
                      </span>
                    </div>
                    <h3 className="font-display mt-1 text-xl font-normal">{rel.name}</h3>
                    <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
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
