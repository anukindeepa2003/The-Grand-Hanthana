import React from 'react';
import type { Metadata } from 'next';
import { getBootstrap, getCmsPage, getGallery } from '@/lib/api';
import { GalleryGrid } from '@/components/public/GalleryGrid';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('gallery')]);
  return {
    title: page?.metaTitle || `Gallery | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function GalleryPage() {
  const items = await getGallery();

  return (
    <div className="pt-32 pb-24">
      <div className="container-wide space-y-12">
        <div className="han-blur-stagger max-w-2xl space-y-4">
          <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">Gallery</p>
          <h1 className="han-word-reveal text-display-h1">
            Visual poetry,{' '}
            <span className="text-[var(--ink-muted)]">above the clouds</span>
          </h1>
          <p className="han-blur-item text-base text-[var(--ink-muted)]">
            Glimpses of our rooms, misty mountain terraces, Ceylon tea table, and the
            surrounding Hanthana hills.
          </p>
        </div>

        <GalleryGrid items={items} />
      </div>
    </div>
  );
}
