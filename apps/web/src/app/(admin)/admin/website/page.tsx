'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Save } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { MediaUploader } from '@/components/admin/MediaUploader';
import type { CmsPageData, PublicGalleryItem } from '@/lib/types';

export default function AdminWebsiteCmsPage() {
  const [pages, setPages] = useState<CmsPageData[]>([]);
  const [activeSlug, setActiveSlug] = useState('home');
  const [gallery, setGallery] = useState<PublicGalleryItem[]>([]);
  const [sectionDrafts, setSectionDrafts] = useState<Record<string, string>>({});
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [pRes, gRes] = await Promise.all([
      adminFetch<{ items: CmsPageData[] }>('/admin/pages'),
      adminFetch<{ items: PublicGalleryItem[] }>('/admin/gallery'),
    ]);
    setPages(pRes.items ?? []);
    setGallery(gRes.items ?? []);
    const drafts: Record<string, string> = {};
    for (const p of pRes.items ?? []) {
      for (const s of p.sections ?? []) {
        drafts[`${p.slug}:${s.sectionKey}`] = JSON.stringify(s.contentJson, null, 2);
      }
    }
    setSectionDrafts(drafts);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const activePage = pages.find((p) => p.slug === activeSlug) ?? pages[0];

  const handleSaveSection = async (slug: string, sectionKey: string) => {
    setError(null);
    try {
      const raw = sectionDrafts[`${slug}:${sectionKey}`];
      const parsed = JSON.parse(raw);
      await adminFetch(`/admin/pages/${slug}/sections/${sectionKey}`, {
        method: 'PUT',
        body: JSON.stringify({ contentJson: parsed }),
      });
      setSavedKey(`${slug}:${sectionKey}`);
      setTimeout(() => setSavedKey(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON or save failed');
    }
  };

  const handleMoveGallery = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= gallery.length) return;
    const next = [...gallery];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setGallery(next);
    await adminFetch('/admin/gallery/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids: next.map((g) => g.id) }),
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Website CMS</p>
        <h1 className="font-display text-3xl">Edit Pages &amp; Gallery</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Every change saves directly to PostgreSQL and refreshes the live website immediately.
        </p>
      </div>

      {error && (
        <p className="rounded-[12px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      {/* Page Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {pages.map((p) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => setActiveSlug(p.slug)}
            className={`rounded-full px-4 py-2 text-xs font-semibold capitalize ${
              activeSlug === p.slug
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
            }`}
          >
            {p.slug.replace(/-/g, ' ')}
          </button>
        ))}
      </div>

      {/* Section Accordion Cards */}
      {activePage && (
        <div className="space-y-4">
          {activePage.sections.map((sec) => {
            const key = `${activePage.slug}:${sec.sectionKey}`;
            const isSaved = savedKey === key;
            return (
              <div
                key={sec.id}
                className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl capitalize">
                    {sec.sectionKey.replace(/_/g, ' ')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleSaveSection(activePage.slug, sec.sectionKey)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
                  >
                    {isSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                    {isSaved ? 'Live!' : 'Save Live'}
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={sectionDrafts[key] ?? ''}
                  onChange={(e) =>
                    setSectionDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="w-full rounded-[12px] bg-[var(--surface-tint)] p-3 font-mono text-xs outline-none"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile-First Photo Upload & Up/Down Reorder Gallery */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Photo Gallery</h2>
          <MediaUploader
            onUploaded={async (asset) => {
              await adminFetch('/admin/gallery', {
                method: 'POST',
                body: JSON.stringify({
                  mediaAssetId: asset.id,
                  category: 'PROPERTY',
                  caption: asset.altText || 'The Grand Hanthana',
                  isFeatured: false,
                  isPublished: true,
                }),
              });
              await load();
            }}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.map((g, idx) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3"
            >
              <div className="flex items-center gap-3">
                <img
                  src={g.mediaAsset?.thumbPath || g.mediaAsset?.storagePath || '/images/seed/gallery-hero.webp'}
                  alt={g.caption}
                  className="h-14 w-14 rounded-[10px] object-cover"
                />
                <div className="text-xs">
                  <p className="font-semibold">{g.caption}</p>
                  <p className="text-[10px] text-[var(--ink-muted)]">{g.category}</p>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void handleMoveGallery(idx, -1)}
                  aria-label="Move photo up"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === gallery.length - 1}
                  onClick={() => void handleMoveGallery(idx, 1)}
                  aria-label="Move photo down"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
