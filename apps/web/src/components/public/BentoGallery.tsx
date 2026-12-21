'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';

export interface GalleryPhoto {
  src: string;
  alt: string;
  caption?: string;
}

export function BentoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (photos.length === 0) return null;
  const visible = photos.slice(0, 5);

  const openPhoto = (idx: number) => setActiveIndex(idx);
  const close = () => setActiveIndex(null);
  const prev = () =>
    setActiveIndex((i) => (i === null ? 0 : (i - 1 + photos.length) % photos.length));
  const next = () =>
    setActiveIndex((i) => (i === null ? 0 : (i + 1) % photos.length));

  return (
    <>
      <div className="grid gap-3 md:grid-cols-12 md:grid-rows-2">
        {visible[0] && (
          <button
            type="button"
            onClick={() => openPhoto(0)}
            className="group relative overflow-hidden rounded-[16px] md:col-span-6 md:row-span-2"
          >
            <img
              src={visible[0].src}
              alt={visible[0].alt}
              className="h-72 w-full object-cover transition duration-700 group-hover:scale-105 md:h-[460px]"
            />
          </button>
        )}
        {visible.slice(1).map((photo, idx) => (
          <button
            key={`${photo.src}-${idx}`}
            type="button"
            onClick={() => openPhoto(idx + 1)}
            className="group relative overflow-hidden rounded-[16px] md:col-span-3"
          >
            <img
              src={photo.src}
              alt={photo.alt}
              className="h-44 w-full object-cover transition duration-700 group-hover:scale-105 md:h-[224px]"
            />
          </button>
        ))}
      </div>

      <PortalModal
        open={activeIndex !== null}
        onClose={close}
        title={activeIndex !== null ? photos[activeIndex]?.caption || photos[activeIndex]?.alt : ''}
        maxWidthClass="max-w-5xl"
      >
        {activeIndex !== null && photos[activeIndex] && (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-[14px] bg-[var(--surface-inverse)]">
              <img
                src={photos[activeIndex].src}
                alt={photos[activeIndex].alt}
                className="max-h-[68vh] w-full object-contain"
              />
            </div>
            {photos.length > 1 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={prev}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <span className="text-xs text-[var(--ink-muted)]">
                  {activeIndex + 1} / {photos.length}
                </span>
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </PortalModal>
    </>
  );
}
