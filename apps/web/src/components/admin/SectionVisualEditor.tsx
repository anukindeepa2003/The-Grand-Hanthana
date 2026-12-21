'use client';

import React, { useState } from 'react';
import {
  Check,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { ImageSlotPicker } from '@/components/admin/MediaPickerModal';

export interface SectionMetadata {
  label: string;
  placement: string;
  publicHref: string;
  darkPreview?: boolean;
}

const PAGE_URL_MAP: Record<string, string> = {
  home: '/',
  about: '/about',
  accommodation: '/accommodation',
  experiences: '/experiences',
  gallery: '/gallery',
  contact: '/contact',
  book: '/book',
  'privacy-policy': '/privacy-policy',
  'terms-and-conditions': '/terms-and-conditions',
  'booking-terms': '/book',
};

const SECTION_META: Record<string, { label: string; placement: string; darkPreview?: boolean }> = {
  hero: {
    label: 'Hero Banner',
    placement: 'Top of page — first impression headline, buttons & hero photo',
  },
  outside_bento: {
    label: 'Outside the Sanctuary (Dark Bento)',
    placement: 'Dark forest section with 3 highlights & 3-photo collage',
    darkPreview: true,
  },
  dining: {
    label: 'Dining & Ceylon Tea Table',
    placement: 'Two-column culinary section with dining & tea photography',
  },
  day_timeline: {
    label: 'A Day at Hanthana (Timeline)',
    placement: 'Hour-by-hour guest rhythm over misty mountain backdrop',
    darkPreview: true,
  },
  heritage_story: {
    label: 'Our Heritage Story',
    placement: 'Centered editorial story with two framed side-by-side photos',
  },
  arrival: {
    label: 'Getting Here & Directions',
    placement: 'Arrival guide with train/airport directions & hill photo',
  },
  pre_footer: {
    label: 'Pre-Footer Call-to-Action',
    placement: 'Bottom booking card above the website footer',
  },
  about_story: {
    label: 'Our Story Chapter',
    placement: 'Two-column colonial lounge photo + story paragraphs',
  },
  about_values: {
    label: 'Hospitality Philosophy Cards',
    placement: 'Dark section highlighting core hospitality commitments',
    darkPreview: true,
  },
  about_timeline: {
    label: 'Morning Milestones',
    placement: 'Chronological story highlights on the About page',
  },
  legal_body: {
    label: 'Policy / Legal Document',
    placement: 'Full structured Markdown text shown on this policy page',
  },
  menu_showcase: {
    label: '3-Line Drop-Down Menu Photo Cards',
    placement: 'Top dark curtain menu (≡) — 1 tall left feature card + 2 stacked right cards',
    darkPreview: true,
  },
};

function getString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  return typeof val === 'string' ? val : '';
}

function getArray<T>(obj: Record<string, unknown>, key: string): T[] {
  const val = obj[key];
  return Array.isArray(val) ? (val as T[]) : [];
}

function SectionMiniPreview({
  sectionKey,
  data,
  pageSlug,
}: {
  sectionKey: string;
  data: Record<string, unknown>;
  pageSlug: string;
}) {
  const meta = SECTION_META[sectionKey];
  const isDark = Boolean(meta?.darkPreview);

  const eyebrow = getString(data, 'eyebrow');
  const h1 = getString(data, 'headlinePrimary') || getString(data, 'title');
  const h2 = getString(data, 'headlineMuted');
  const body =
    getString(data, 'subtitle') ||
    getString(data, 'body') ||
    getString(data, 'description') ||
    getString(data, 'summary') ||
    getArray<string>(data, 'paragraphs')[0] ||
    '';

  // Gather preview photos from whichever image keys exist in this section
  const previewImages: string[] = [];
  if (sectionKey === 'menu_showcase') {
    for (const key of ['featuredCard', 'topCard', 'bottomCard']) {
      const card = data[key] as { imageUrl?: string } | undefined;
      if (card?.imageUrl) previewImages.push(card.imageUrl);
    }
  }
  for (const k of ['imageUrl', 'primaryImageUrl', 'secondaryImageUrl']) {
    const v = getString(data, k);
    if (v) previewImages.push(v);
  }
  const floatImgs = getArray<{ url?: string }>(data, 'floatingImages');
  for (const img of floatImgs) {
    if (img?.url && !previewImages.includes(img.url)) previewImages.push(img.url);
  }
  const arrImages = getArray<{ url?: string }>(data, 'images');
  for (const img of arrImages) {
    if (img?.url && !previewImages.includes(img.url)) previewImages.push(img.url);
  }
  const entryImages = getArray<{ imageUrl?: string }>(data, 'entries');
  for (const entry of entryImages) {
    if (entry?.imageUrl && !previewImages.includes(entry.imageUrl)) {
      previewImages.push(entry.imageUrl);
    }
  }
  if (previewImages.length === 0 && sectionKey === 'day_timeline') {
    previewImages.push('/images/seed/outside-ridge.webp');
  }
  if (previewImages.length === 0 && sectionKey === 'arrival') {
    previewImages.push('/images/seed/contact-hero.webp');
  }
  if (previewImages.length === 0 && sectionKey === 'pre_footer') {
    previewImages.push('/images/seed/rooms-hero.webp');
  }

  return (
    <div
      className={`overflow-hidden rounded-[14px] border p-4 ${
        isDark
          ? 'border-white/15 bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
          : 'border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[var(--surface-inverse)]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${
            isDark
              ? 'bg-white/10 text-[var(--accent-on-dark)]'
              : 'bg-[var(--surface-tint)] text-[var(--accent-primary)]'
          }`}
        >
          Live Preview · {pageSlug.replace(/-/g, ' ')} page
        </span>
        <a
          href={PAGE_URL_MAP[pageSlug] || '/'}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 text-[11px] font-semibold underline-offset-2 hover:underline ${
            isDark ? 'text-[var(--accent-on-dark)]' : 'text-[var(--accent-primary)]'
          }`}
        >
          View on site <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
        <div className={previewImages.length > 0 ? 'space-y-1.5 sm:col-span-7' : 'space-y-1.5 sm:col-span-12'}>
          {eyebrow && (
            <p
              className={`text-[10px] font-semibold tracking-widest uppercase ${
                isDark ? 'text-[var(--accent-on-dark)]' : 'text-[var(--accent-primary)]'
              }`}
            >
              {eyebrow}
            </p>
          )}
          <p className="font-display text-xl leading-snug">
            {h1}{' '}
            {h2 && (
              <span className={isDark ? 'text-[var(--ink-inverse-muted)]' : 'text-[var(--ink-muted)]'}>
                {h2}
              </span>
            )}
          </p>
          {body && (
            <p
              className={`line-clamp-2 text-xs ${
                isDark ? 'text-[var(--ink-inverse-muted)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {body}
            </p>
          )}
        </div>

        {previewImages.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 sm:col-span-5">
            {previewImages.slice(0, 3).map((src, i) => (
              <img
                key={`${src}-${i}`}
                src={src}
                alt="Section preview"
                className={`rounded-[10px] object-cover ${
                  previewImages.length === 1
                    ? 'col-span-3 h-28 w-full'
                    : previewImages.length === 2
                      ? i === 0
                        ? 'col-span-2 h-24 w-full'
                        : 'col-span-1 h-24 w-full'
                      : 'col-span-1 h-24 w-full'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface SectionVisualEditorProps {
  pageSlug: string;
  sectionKey: string;
  initialContent: Record<string, unknown>;
  initialVisible: boolean;
  onSave: (contentJson: Record<string, unknown>, isVisible: boolean) => Promise<void>;
}

export function SectionVisualEditor({
  pageSlug,
  sectionKey,
  initialContent,
  initialVisible,
  onSave,
}: SectionVisualEditorProps) {
  const [data, setData] = useState<Record<string, unknown>>(() => structuredClone(initialContent));
  const [isVisible, setIsVisible] = useState(initialVisible);
  const [showJson, setShowJson] = useState(false);
  const [rawJson, setRawJson] = useState(() => JSON.stringify(initialContent, null, 2));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = SECTION_META[sectionKey] ?? {
    label: sectionKey.replace(/_/g, ' '),
    placement: 'Website content section',
  };

  const updateField = (key: string, value: unknown) => {
    setData((prev) => {
      const next = { ...prev, [key]: value };
      setRawJson(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = showJson ? (JSON.parse(rawJson) as Record<string, unknown>) : data;
      await onSave(payload, isVisible);
      setData(payload);
      setRawJson(JSON.stringify(payload, null, 2));
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save section');
    } finally {
      setSaving(false);
    }
  };

  const hasEditorialHeader = sectionKey !== 'legal_body' && sectionKey !== 'menu_showcase';

  return (
    <div className="space-y-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">{meta.label}</h2>
          <p className="text-xs text-[var(--ink-muted)]">{meta.placement}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsVisible((v) => !v)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              isVisible
                ? 'border-[var(--status-available)]/40 bg-[var(--status-available)]/10 text-[var(--status-available)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-[var(--ink-muted)]'
            }`}
          >
            {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {isVisible ? 'Visible on Site' : 'Hidden'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!showJson) {
                setRawJson(JSON.stringify(data, null, 2));
              } else {
                try {
                  setData(JSON.parse(rawJson) as Record<string, unknown>);
                } catch {
                  // keep current structured data if raw JSON incomplete
                }
              }
              setShowJson((s) => !s);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
            title="Toggle Advanced JSON"
          >
            <Code2 className="h-3.5 w-3.5" />
            {showJson ? 'Visual Editor' : 'JSON'}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
          >
            {saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            {saved ? 'Saved Live!' : saving ? 'Saving...' : 'Save Live'}
          </button>
        </div>
      </div>

      {/* Live Visual Mini-Preview */}
      <SectionMiniPreview sectionKey={sectionKey} data={data} pageSlug={pageSlug} />

      {error && (
        <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 px-3 py-2 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      {showJson ? (
        <textarea
          rows={12}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          className="w-full rounded-[12px] bg-[var(--surface-tint)] p-3 font-mono text-xs outline-none"
        />
      ) : (
        <div className="space-y-4 text-xs">
          {/* Editorial Header Fields */}
          {hasEditorialHeader && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Small Label (Eyebrow)</span>
                <input
                  value={getString(data, 'eyebrow')}
                  onChange={(e) => updateField('eyebrow', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Main Headline</span>
                <input
                  value={getString(data, 'headlinePrimary')}
                  onChange={(e) => updateField('headlinePrimary', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Muted Accent Headline</span>
                <input
                  value={getString(data, 'headlineMuted')}
                  onChange={(e) => updateField('headlineMuted', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
            </div>
          )}

          {/* HERO SECTION */}
          {sectionKey === 'hero' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Intro Subtitle</span>
                <textarea
                  rows={2}
                  value={getString(data, 'subtitle')}
                  onChange={(e) => updateField('subtitle', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Primary Button Label</span>
                  <input
                    value={getString(data, 'ctaLabel')}
                    onChange={(e) => updateField('ctaLabel', e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Secondary Link Label</span>
                  <input
                    value={getString(data, 'secondaryCtaLabel')}
                    onChange={(e) => updateField('secondaryCtaLabel', e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
              </div>
              <ImageSlotPicker
                label="Hero Photograph"
                imageUrl={getString(data, 'imageUrl')}
                imageAlt={getString(data, 'imageAlt')}
                onChange={({ url, alt }) => {
                  updateField('imageUrl', url);
                  if (alt) updateField('imageAlt', alt);
                }}
              />
              {pageSlug === 'home' && (
                <label className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-3">
                  <div>
                    <p className="font-semibold text-[var(--surface-inverse)]">
                      Opening Portal Animation (GH → Peaks → Ceylon Tea Leaf)
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Plays on fresh homepage visits / full reloads; skipped during in-site navigation.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={data.showIntroPreloader !== false}
                    onChange={(e) => updateField('showIntroPreloader', e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[var(--accent-primary)]"
                  />
                </label>
              )}
            </div>
          )}

          {/* OUTSIDE BENTO SECTION */}
          {sectionKey === 'outside_bento' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Section Description</span>
                <textarea
                  rows={2}
                  value={getString(data, 'description')}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>

              {/* Highlights list */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-muted)]">Feature Highlights</span>
                  <button
                    type="button"
                    onClick={() => {
                      const list = getArray<{ title: string; description: string; iconKey?: string }>(
                        data,
                        'highlights',
                      );
                      updateField('highlights', [
                        ...list,
                        { title: 'New Highlight', description: 'Short description', iconKey: 'mountain' },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Highlight
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {getArray<{ title: string; description: string; iconKey?: string }>(
                    data,
                    'highlights',
                  ).map((item, idx, arr) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[var(--accent-primary)] uppercase">
                          Highlight #{idx + 1}
                        </span>
                        {arr.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'highlights',
                                arr.filter((_, i) => i !== idx),
                              )
                            }
                            className="text-[var(--status-unavailable)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...item, title: e.target.value };
                          updateField('highlights', next);
                        }}
                        className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5 font-semibold"
                      />
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...item, description: e.target.value };
                          updateField('highlights', next);
                        }}
                        className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 5 Bento Camera-Zoom Photos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-muted)]">
                    Bento Camera-Zoom Photographs (Photo #1 is the Center Zoom Hero)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const list = getArray<{ url: string; alt: string; caption?: string }>(
                        data,
                        'images',
                      );
                      updateField('images', [
                        ...list,
                        {
                          url: '/images/seed/hero-hanthana.webp',
                          alt: 'Hanthana hills view',
                          caption: 'Hanthana Ridge',
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Photo
                  </button>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {getArray<{ url: string; alt: string; caption?: string }>(data, 'images').map(
                    (img, idx, arr) => (
                      <ImageSlotPicker
                        key={idx}
                        label={idx === 0 ? 'Photo #1 (Center Zoom Focal)' : `Bento Photo #${idx + 1}`}
                        imageUrl={img.url}
                        imageAlt={img.alt}
                        onChange={({ url, alt }) => {
                          const next = [...arr];
                          next[idx] = { ...img, url, alt };
                          updateField('images', next);
                        }}
                        onClear={
                          arr.length > 1
                            ? () =>
                                updateField(
                                  'images',
                                  arr.filter((_, i) => i !== idx),
                                )
                            : undefined
                        }
                      />
                    ),
                  )}
                </div>
              </div>
            </div>
          )}

          {/* DINING SECTION */}
          {sectionKey === 'dining' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Dining Story Text</span>
                <textarea
                  rows={3}
                  value={getString(data, 'body')}
                  onChange={(e) => updateField('body', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                <ImageSlotPicker
                  label="Main Dining Photo"
                  imageUrl={getString(data, 'imageUrl')}
                  imageAlt={getString(data, 'imageAlt')}
                  onChange={({ url, alt }) => {
                    updateField('imageUrl', url);
                    if (alt) updateField('imageAlt', alt);
                  }}
                />
                <ImageSlotPicker
                  label="Secondary Inset Photo (Tea / Dish)"
                  imageUrl={getString(data, 'secondaryImageUrl')}
                  imageAlt={getString(data, 'secondaryImageAlt')}
                  onChange={({ url, alt }) => {
                    updateField('secondaryImageUrl', url);
                    if (alt) updateField('secondaryImageAlt', alt);
                  }}
                />
              </div>
            </div>
          )}

          {/* DAY TIMELINE / DAY RHYTHM SECTION */}
          {sectionKey === 'day_timeline' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-muted)]">
                  Daily Moments (Time / Title, Copy &amp; Optional Photo)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const list = getArray<{
                      timeLabel: string;
                      title: string;
                      description: string;
                      imageUrl?: string;
                      imageAlt?: string;
                    }>(data, 'entries');
                    updateField('entries', [
                      ...list,
                      {
                        timeLabel: '16:30',
                        title: 'Afternoon Tea',
                        description: 'Ceylon tea on the ridge.',
                        imageUrl: '/images/seed/hanthana-tea-harvest.webp',
                        imageAlt: 'Afternoon tea in Hanthana',
                      },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                >
                  <Plus className="h-3 w-3" /> Add Moment
                </button>
              </div>
              <div className="space-y-3">
                {getArray<{
                  timeLabel: string;
                  title: string;
                  description: string;
                  imageUrl?: string;
                  imageAlt?: string;
                }>(data, 'entries').map((entry, idx, arr) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        value={entry.timeLabel}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...entry, timeLabel: e.target.value };
                          updateField('entries', next);
                        }}
                        placeholder="Morning / 06:00"
                        className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-semibold sm:col-span-2"
                      />
                      <input
                        value={entry.title}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...entry, title: e.target.value };
                          updateField('entries', next);
                        }}
                        placeholder="Title"
                        className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-semibold sm:col-span-3"
                      />
                      <input
                        value={entry.description}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...entry, description: e.target.value };
                          updateField('entries', next);
                        }}
                        placeholder="Description"
                        className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 sm:col-span-6"
                      />
                      <div className="flex items-center justify-end sm:col-span-1">
                        {arr.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'entries',
                                arr.filter((_, i) => i !== idx),
                              )
                            }
                            className="text-[var(--status-unavailable)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <ImageSlotPicker
                      label={`Moment #${idx + 1} Photo (Optional — used on Rooms page)`}
                      imageUrl={entry.imageUrl || ''}
                      imageAlt={entry.imageAlt || entry.title}
                      onChange={({ url, alt }) => {
                        const next = [...arr];
                        next[idx] = { ...entry, imageUrl: url, imageAlt: alt || entry.title };
                        updateField('entries', next);
                      }}
                      onClear={
                        entry.imageUrl
                          ? () => {
                              const next = [...arr];
                              next[idx] = { ...entry, imageUrl: undefined, imageAlt: undefined };
                              updateField('entries', next);
                            }
                          : undefined
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HERITAGE STORY SECTION */}
          {sectionKey === 'heritage_story' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Story Narrative</span>
                <textarea
                  rows={3}
                  value={getString(data, 'body')}
                  onChange={(e) => updateField('body', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Pull Quote (Optional)</span>
                <input
                  value={getString(data, 'quote')}
                  onChange={(e) => updateField('quote', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <div className="space-y-2">
                <span className="font-semibold text-[var(--ink-muted)]">
                  4 Floating Corner Photos (Mouse-Parallax Story Stage)
                </span>
                <div className="grid gap-3 md:grid-cols-2">
                  {(['Top-Left Floating Photo', 'Top-Right Floating Photo', 'Bottom-Left Floating Photo', 'Bottom-Right Floating Photo'] as const).map(
                    (cornerLabel, idx) => {
                      const current = getArray<{ url: string; alt: string }>(data, 'floatingImages');
                      const fallbackDefaults = [
                        { url: getString(data, 'primaryImageUrl') || '/images/seed/about-story.webp', alt: 'Hospitality' },
                        { url: '/images/seed/room-1.webp', alt: 'Suite view' },
                        { url: '/images/seed/dining-table.webp', alt: 'Terrace dining' },
                        { url: getString(data, 'secondaryImageUrl') || '/images/seed/hanthana-tea-harvest.webp', alt: 'Tea slopes' },
                      ];
                      const item = current[idx] ?? fallbackDefaults[idx];
                      return (
                        <ImageSlotPicker
                          key={cornerLabel}
                          label={cornerLabel}
                          imageUrl={item.url}
                          imageAlt={item.alt}
                          onChange={({ url, alt }) => {
                            const next = Array.from({ length: 4 }, (_, i) => current[i] ?? fallbackDefaults[i]);
                            next[idx] = { url, alt };
                            updateField('floatingImages', next);
                            if (idx === 0) updateField('primaryImageUrl', url);
                            if (idx === 3) updateField('secondaryImageUrl', url);
                          }}
                        />
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ARRIVAL SECTION */}
          {sectionKey === 'arrival' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Arrival Summary</span>
                <textarea
                  rows={2}
                  value={getString(data, 'description')}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-muted)]">Directions Cards</span>
                  <button
                    type="button"
                    onClick={() => {
                      const list = getArray<{
                        mode: string;
                        title: string;
                        durationLabel: string;
                        details: string;
                      }>(data, 'directions');
                      updateField('directions', [
                        ...list,
                        { mode: 'Car', title: 'New Route', durationLabel: '20 min', details: 'Route notes' },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Route
                  </button>
                </div>
                {getArray<{
                  mode: string;
                  title: string;
                  durationLabel: string;
                  details: string;
                }>(data, 'directions').map((dir, idx, arr) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        value={dir.mode}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...dir, mode: e.target.value };
                          updateField('directions', next);
                        }}
                        placeholder="Mode (Train / Air)"
                        className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5"
                      />
                      <input
                        value={dir.title}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...dir, title: e.target.value };
                          updateField('directions', next);
                        }}
                        placeholder="Route Title"
                        className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5 font-semibold"
                      />
                      <div className="flex gap-2">
                        <input
                          value={dir.durationLabel}
                          onChange={(e) => {
                            const next = [...arr];
                            next[idx] = { ...dir, durationLabel: e.target.value };
                            updateField('directions', next);
                          }}
                          placeholder="15 min · 4.3 km"
                          className="flex-1 rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5"
                        />
                        {arr.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'directions',
                                arr.filter((_, i) => i !== idx),
                              )
                            }
                            className="text-[var(--status-unavailable)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={dir.details}
                      onChange={(e) => {
                        const next = [...arr];
                        next[idx] = { ...dir, details: e.target.value };
                        updateField('directions', next);
                      }}
                      className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRE-FOOTER SECTION */}
          {sectionKey === 'pre_footer' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Description</span>
                <textarea
                  rows={2}
                  value={getString(data, 'description')}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Primary CTA Button</span>
                  <input
                    value={getString(data, 'primaryCtaLabel')}
                    onChange={(e) => updateField('primaryCtaLabel', e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Secondary CTA Label</span>
                  <input
                    value={getString(data, 'secondaryCtaLabel')}
                    onChange={(e) => updateField('secondaryCtaLabel', e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
              </div>
              <ImageSlotPicker
                label="Banner Panorama Photo (Optional — shown above overlapping CTA card)"
                imageUrl={getString(data, 'imageUrl')}
                imageAlt={getString(data, 'imageAlt') || 'Panoramic sanctuary view'}
                onChange={({ url, alt }) => {
                  updateField('imageUrl', url);
                  if (alt) updateField('imageAlt', alt);
                }}
                onClear={
                  getString(data, 'imageUrl')
                    ? () => {
                        updateField('imageUrl', undefined);
                        updateField('imageAlt', undefined);
                      }
                    : undefined
                }
              />
            </div>
          )}

          {/* ABOUT STORY SECTION */}
          {sectionKey === 'about_story' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-muted)]">Story Paragraphs</span>
                  <button
                    type="button"
                    onClick={() => {
                      const list = getArray<string>(data, 'paragraphs');
                      updateField('paragraphs', [...list, 'New paragraph...']);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Paragraph
                  </button>
                </div>
                {getArray<string>(data, 'paragraphs').map((para, idx, arr) => (
                  <div key={idx} className="flex gap-2">
                    <textarea
                      rows={3}
                      value={para}
                      onChange={(e) => {
                        const next = [...arr];
                        next[idx] = e.target.value;
                        updateField('paragraphs', next);
                      }}
                      className="flex-1 rounded-[10px] bg-[var(--surface-tint)] px-3 py-2 outline-none"
                    />
                    {arr.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'paragraphs',
                            arr.filter((_, i) => i !== idx),
                          )
                        }
                        className="self-start p-2 text-[var(--status-unavailable)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <span className="font-semibold text-[var(--ink-muted)]">
                  4 Floating Corner Photos (About Story Stage)
                </span>
                <div className="grid gap-3 md:grid-cols-2">
                  {(['Top-Left Floating Photo', 'Top-Right Floating Photo', 'Bottom-Left Floating Photo', 'Bottom-Right Floating Photo'] as const).map(
                    (cornerLabel, idx) => {
                      const current = getArray<{ url: string; alt: string }>(data, 'floatingImages');
                      const fallbackDefaults = [
                        { url: getString(data, 'imageUrl') || '/images/seed/about-story.webp', alt: 'Colonial lounge' },
                        { url: '/images/seed/room-2.webp', alt: 'Mountain balcony room' },
                        { url: '/images/seed/kandy-temple.webp', alt: 'Sri Dalada Maligawa' },
                        { url: '/images/seed/hanthana-valley-sunrise.webp', alt: 'Hanthana sunrise' },
                      ];
                      const item = current[idx] ?? fallbackDefaults[idx];
                      return (
                        <ImageSlotPicker
                          key={cornerLabel}
                          label={cornerLabel}
                          imageUrl={item.url}
                          imageAlt={item.alt}
                          onChange={({ url, alt }) => {
                            const next = Array.from({ length: 4 }, (_, i) => current[i] ?? fallbackDefaults[i]);
                            next[idx] = { url, alt };
                            updateField('floatingImages', next);
                            if (idx === 0) updateField('imageUrl', url);
                          }}
                        />
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABOUT VALUES SECTION */}
          {sectionKey === 'about_values' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-muted)]">Hospitality Values</span>
                <button
                  type="button"
                  onClick={() => {
                    const list = getArray<{ title: string; description: string; iconKey?: string }>(
                      data,
                      'values',
                    );
                    updateField('values', [
                      ...list,
                      { title: 'New Commitment', description: 'Describe your promise to guests.' },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                >
                  <Plus className="h-3 w-3" /> Add Value
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {getArray<{ title: string; description: string; iconKey?: string }>(
                  data,
                  'values',
                ).map((val, idx, arr) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[var(--accent-primary)] uppercase">
                        Value #{idx + 1}
                      </span>
                      {arr.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'values',
                              arr.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-[var(--status-unavailable)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      value={val.title}
                      onChange={(e) => {
                        const next = [...arr];
                        next[idx] = { ...val, title: e.target.value };
                        updateField('values', next);
                      }}
                      className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5 font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={val.description}
                      onChange={(e) => {
                        const next = [...arr];
                        next[idx] = { ...val, description: e.target.value };
                        updateField('values', next);
                      }}
                      className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABOUT TIMELINE SECTION */}
          {sectionKey === 'about_timeline' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-muted)]">Milestones</span>
                <button
                  type="button"
                  onClick={() => {
                    const list = getArray<{
                      yearOrTime: string;
                      title: string;
                      description: string;
                    }>(data, 'milestones');
                    updateField('milestones', [
                      ...list,
                      { yearOrTime: '17:00', title: 'Golden Hour', description: 'Mist settles over the valley.' },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold"
                >
                  <Plus className="h-3 w-3" /> Add Milestone
                </button>
              </div>
              {getArray<{ yearOrTime: string; title: string; description: string }>(
                data,
                'milestones',
              ).map((m, idx, arr) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 sm:grid-cols-12"
                >
                  <input
                    value={m.yearOrTime}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = { ...m, yearOrTime: e.target.value };
                      updateField('milestones', next);
                    }}
                    className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-semibold sm:col-span-2"
                  />
                  <input
                    value={m.title}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = { ...m, title: e.target.value };
                      updateField('milestones', next);
                    }}
                    className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-semibold sm:col-span-3"
                  />
                  <input
                    value={m.description}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = { ...m, description: e.target.value };
                      updateField('milestones', next);
                    }}
                    className="rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 sm:col-span-6"
                  />
                  <div className="flex items-center justify-end sm:col-span-1">
                    {arr.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'milestones',
                            arr.filter((_, i) => i !== idx),
                          )
                        }
                        className="text-[var(--status-unavailable)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 3-LINE CURTAIN MENU SHOWCASE CARDS */}
          {sectionKey === 'menu_showcase' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Menu Eyebrow Heading</span>
                <input
                  value={getString(data, 'eyebrow')}
                  onChange={(e) => updateField('eyebrow', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>

              <div className="grid gap-4 lg:grid-cols-3">
                {(
                  [
                    ['featuredCard', 'Tall Left Feature Card'],
                    ['topCard', 'Top-Right Stacked Card'],
                    ['bottomCard', 'Bottom-Right Stacked Card'],
                  ] as const
                ).map(([cardKey, slotTitle]) => {
                  const card = (data[cardKey] as {
                    title?: string;
                    subtitle?: string;
                    href?: string;
                    imageUrl?: string;
                    imageAlt?: string;
                  }) ?? {
                    title: '',
                    subtitle: '',
                    href: '/',
                    imageUrl: '',
                    imageAlt: '',
                  };
                  const updateCard = (patch: Partial<typeof card>) =>
                    updateField(cardKey, { ...card, ...patch });

                  return (
                    <div
                      key={cardKey}
                      className="space-y-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5"
                    >
                      <p className="text-[11px] font-bold text-[var(--accent-primary)] uppercase">
                        {slotTitle}
                      </p>
                      <ImageSlotPicker
                        label="Card Photo"
                        imageUrl={card.imageUrl || ''}
                        imageAlt={card.imageAlt || card.title || ''}
                        onChange={({ url, alt }) => updateCard({ imageUrl: url, imageAlt: alt })}
                      />
                      <label className="block space-y-1">
                        <span className="font-semibold text-[var(--ink-muted)]">Card Title</span>
                        <input
                          value={card.title || ''}
                          onChange={(e) => updateCard({ title: e.target.value })}
                          className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-semibold"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-[var(--ink-muted)]">Subtitle</span>
                        <input
                          value={card.subtitle || ''}
                          onChange={(e) => updateCard({ subtitle: e.target.value })}
                          className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-[var(--ink-muted)]">Link Destination</span>
                        <input
                          value={card.href || '/'}
                          onChange={(e) => updateCard({ href: e.target.value })}
                          placeholder="/accommodation"
                          className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2 font-mono"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* LEGAL BODY SECTION */}
          {sectionKey === 'legal_body' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Document Title</span>
                  <input
                    value={getString(data, 'title')}
                    onChange={(e) => updateField('title', e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-muted)]">Effective Date</span>
                  <input
                    value={getString(data, 'effectiveDate')}
                    onChange={(e) => updateField('effectiveDate', e.target.value)}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Short Summary</span>
                <textarea
                  rows={2}
                  value={getString(data, 'summary')}
                  onChange={(e) => updateField('summary', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink-muted)]">Full Policy Text (Markdown)</span>
                <textarea
                  rows={10}
                  value={getString(data, 'bodyMarkdown')}
                  onChange={(e) => updateField('bodyMarkdown', e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 font-mono text-xs outline-none"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
