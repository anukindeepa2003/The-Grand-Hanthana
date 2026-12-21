'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import type { PublicGalleryItem } from '@/lib/types';

const CATEGORIES = ['ALL', 'PROPERTY', 'ROOMS', 'DINING', 'SURROUNDINGS'] as const;

const FALLBACK_GALLERY: Array<{ id: string; category: string; caption: string; src: string }> = [
  { id: 'f1', category: 'PROPERTY', caption: 'Morning Light Across Hanthana Tea Hills', src: '/images/seed/hero-hanthana.webp' },
  { id: 'f2', category: 'ROOMS', caption: 'Grand Deluxe Family Suite & Soaking Bath', src: '/images/seed/room-1.webp' },
  { id: 'f3', category: 'ROOMS', caption: 'Deluxe Double Room Sunrise Balcony', src: '/images/seed/room-2.webp' },
  { id: 'f4', category: 'DINING', caption: 'Candlelit Private Terrace Dining', src: '/images/seed/dining-table.webp' },
  { id: 'f5', category: 'PROPERTY', caption: 'Colonial Lounge & Kandyan Hospitality', src: '/images/seed/about-story.webp' },
  { id: 'f6', category: 'ROOMS', caption: 'Standard Family Room Forest View', src: '/images/seed/room-4.webp' },
  { id: 'f7', category: 'ROOMS', caption: 'Twin Brown Room Teak Interiors', src: '/images/seed/room-5.webp' },
  { id: 'f8', category: 'DINING', caption: 'Single-Estate Ceylon Tea Harvest', src: '/images/seed/hanthana-tea-harvest.webp' },
  { id: 'f9', category: 'SURROUNDINGS', caption: 'Sunburst Over Hanthana Valley Mist', src: '/images/seed/hanthana-valley-sunrise.webp' },
  { id: 'f10', category: 'SURROUNDINGS', caption: 'Sri Dalada Maligawa & Kandy Lake', src: '/images/seed/kandy-temple.webp' },
  { id: 'f11', category: 'SURROUNDINGS', caption: 'Traditional Kandyan Cultural Dance', src: '/images/seed/kandy-dancer.webp' },
  { id: 'f12', category: 'SURROUNDINGS', caption: 'Ceremonial Highland Tusker Heritage', src: '/images/seed/kandy-tusker.webp' },
];

export function GalleryGrid({ items }: { items: PublicGalleryItem[] }) {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const normalized =
    items.length > 0
      ? items.map((item) => ({
          id: item.id,
          category: item.category,
          caption: item.caption,
          src: item.mediaAsset?.storagePath || '/images/seed/gallery-hero.webp',
        }))
      : FALLBACK_GALLERY;

  const filtered =
    filter === 'ALL' ? normalized : normalized.filter((i) => i.category === filter);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setFilter(cat);
              setActiveIdx(null);
            }}
            className={`rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition ${
              filter === cat
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className="group relative overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-inverse)] text-left"
          >
            <img
              src={item.src}
              alt={item.caption}
              className="h-64 w-full object-cover transition duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B2B22]/85 via-[#1B2B22]/30 to-transparent p-4 text-[var(--surface-canvas)]">
              <p className="text-[10px] font-semibold tracking-widest text-[var(--accent-on-dark)] uppercase">
                {item.category}
              </p>
              <p className="font-display text-lg">{item.caption}</p>
            </div>
          </button>
        ))}
      </div>

      <PortalModal
        open={activeIdx !== null}
        onClose={() => setActiveIdx(null)}
        title={activeIdx !== null ? filtered[activeIdx]?.caption : ''}
        maxWidthClass="max-w-5xl"
      >
        {activeIdx !== null && filtered[activeIdx] && (
          <div className="space-y-4">
            <img
              src={filtered[activeIdx].src}
              alt={filtered[activeIdx].caption}
              className="max-h-[68vh] w-full rounded-[12px] object-contain"
            />
            {filtered.length > 1 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIdx((i) => (i === null ? 0 : (i - 1 + filtered.length) % filtered.length))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="text-xs text-[var(--ink-muted)]">
                  {activeIdx + 1} / {filtered.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIdx((i) => (i === null ? 0 : (i + 1) % filtered.length))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </PortalModal>
    </div>
  );
}
