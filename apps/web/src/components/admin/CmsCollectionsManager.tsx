'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  FolderOpen,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { MediaUploader } from '@/components/admin/MediaUploader';
import { ImageSlotPicker, MediaPickerModal } from '@/components/admin/MediaPickerModal';
import { PortalModal } from '@/components/ui/PortalModal';
import type {
  MediaAssetDto,
  PublicAttraction,
  PublicExperience,
  PublicFaqItem,
  PublicGalleryItem,
  PublicTestimonial,
} from '@/lib/types';

type GalleryCategory = 'PROPERTY' | 'ROOMS' | 'DINING' | 'SURROUNDINGS';
const GALLERY_CATEGORIES: GalleryCategory[] = ['PROPERTY', 'ROOMS', 'DINING', 'SURROUNDINGS'];

interface AdminGalleryItem extends PublicGalleryItem {
  isPublished?: boolean;
  mediaAssetId?: string;
}

interface AdminExperience extends PublicExperience {
  heroImageId?: string | null;
  isPublished?: boolean;
}

interface AdminAttraction extends PublicAttraction {
  imageId?: string | null;
  isPublished?: boolean;
}

interface AdminTestimonial extends PublicTestimonial {
  isPublished?: boolean;
}

interface AdminFaq extends PublicFaqItem {
  isPublished?: boolean;
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

/* ============================================================================
 * 1. PHOTO GALLERY MANAGER (Category filter + Upload Category + Edit + Delete)
 * ========================================================================== */
export function AdminGalleryManager() {
  const [items, setItems] = useState<AdminGalleryItem[]>([]);
  const [filterCat, setFilterCat] = useState<'ALL' | GalleryCategory>('ALL');
  const [uploadCat, setUploadCat] = useState<GalleryCategory>('PROPERTY');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminGalleryItem[] }>('/admin/gallery');
    const list = res.items ?? [];
    setItems(list);
    const nextCaps: Record<string, string> = {};
    for (const g of list) nextCaps[g.id] = g.caption || '';
    setCaptions(nextCaps);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const addAssetToGallery = async (asset: MediaAssetDto) => {
    setError(null);
    try {
      await adminFetch('/admin/gallery', {
        method: 'POST',
        body: JSON.stringify({
          mediaAssetId: asset.id,
          category: uploadCat,
          caption: asset.altText || 'The Grand Hanthana',
          isFeatured: false,
          isPublished: true,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add gallery photo');
    }
  };

  const updateItem = async (id: string, patch: Record<string, unknown>) => {
    setError(null);
    try {
      await adminFetch(`/admin/gallery/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setSavedId(id);
      setTimeout(() => setSavedId(null), 1500);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update photo');
    }
  };

  const deleteItem = async (id: string) => {
    if (!window.confirm('Remove this photo from the website Photo Gallery?')) return;
    setError(null);
    try {
      await adminFetch(`/admin/gallery/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete gallery photo');
    }
  };

  const moveItem = async (id: string, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setItems(next);
    await adminFetch('/admin/gallery/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids: next.map((g) => g.id) }),
    });
  };

  const visible =
    filterCat === 'ALL' ? items : items.filter((g) => g.category === filterCat);

  return (
    <div className="space-y-5">
      {/* Add Photos Bar with Category Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--ink-muted)]">Add new photos to:</span>
          <select
            value={uploadCat}
            onChange={(e) => setUploadCat(e.target.value as GalleryCategory)}
            className="min-h-[42px] rounded-full border border-[var(--border-subtle)] bg-[var(--surface-tint)] px-3.5 py-2 font-semibold outline-none"
          >
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent-primary)]"
          >
            <FolderOpen className="h-4 w-4 text-[var(--accent-primary)]" />
            Add from Media Library
          </button>
          <MediaUploader
            label="Upload Photo(s)"
            onUploaded={(asset) => void addAssetToGallery(asset)}
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', ...GALLERY_CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilterCat(c)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              filterCat === c
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
            }`}
          >
            {c} ({c === 'ALL' ? items.length : items.filter((i) => i.category === c).length})
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 px-3 py-2 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      {/* Visual Gallery Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((g) => {
          const fullIdx = items.findIndex((i) => i.id === g.id);
          return (
            <div
              key={g.id}
              className="overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)]"
            >
              <div className="relative h-44 bg-[var(--surface-inverse)]">
                <img
                  src={g.mediaAsset?.storagePath || g.mediaAsset?.thumbPath || '/images/seed/gallery-hero.webp'}
                  alt={g.caption || 'Gallery photo'}
                  className="h-full w-full object-cover"
                />
                <div className="absolute top-2 left-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void updateItem(g.id, { isFeatured: !g.isFeatured })}
                    title={g.isFeatured ? 'Featured photo' : 'Mark as featured'}
                    className={`flex h-8 w-8 items-center justify-center rounded-full shadow ${
                      g.isFeatured
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--surface-inverse)]/75 text-white/80'
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" fill={g.isFeatured ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void updateItem(g.id, { isPublished: !(g.isPublished ?? true) })
                    }
                    title={g.isPublished === false ? 'Hidden on site' : 'Published on site'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-inverse)]/75 text-white shadow"
                  >
                    {g.isPublished === false ? (
                      <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void deleteItem(g.id)}
                  title="Delete from Gallery"
                  className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-inverse)]/80 text-white shadow transition hover:bg-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2.5 p-3.5 text-xs">
                <div className="flex gap-1.5">
                  <input
                    value={captions[g.id] ?? ''}
                    onChange={(e) => setCaptions((prev) => ({ ...prev, [g.id]: e.target.value }))}
                    placeholder="Photo caption..."
                    className="min-w-0 flex-1 rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void updateItem(g.id, { caption: captions[g.id] ?? '' })}
                    className="inline-flex items-center justify-center rounded-[8px] bg-[var(--accent-primary)] px-2.5 text-white"
                    title="Save caption"
                  >
                    {savedId === g.id ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <select
                    value={g.category}
                    onChange={(e) =>
                      void updateItem(g.id, { category: e.target.value as GalleryCategory })
                    }
                    aria-label="Gallery category"
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-1 text-[11px] font-semibold outline-none"
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={fullIdx <= 0}
                      onClick={() => void moveItem(g.id, -1)}
                      aria-label="Move up"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={fullIdx >= items.length - 1}
                      onClick={() => void moveItem(g.id, 1)}
                      aria-label="Move down"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MediaPickerModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={`Add Photos to Gallery (${uploadCat})`}
        multiple
        onSelectMultiple={async (assets) => {
          for (const asset of assets) {
            await addAssetToGallery(asset);
          }
        }}
      />
    </div>
  );
}

/* ============================================================================
 * 2. EXPERIENCES & FACILITIES MANAGER
 * ========================================================================== */
export function AdminExperiencesManager() {
  const [items, setItems] = useState<AdminExperience[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminExperience | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<'FACILITY' | 'EXPERIENCE'>('EXPERIENCE');
  const [summary, setSummary] = useState('');
  const [descriptionMarkdown, setDescriptionMarkdown] = useState('');
  const [durationLabel, setDurationLabel] = useState('');
  const [priceNote, setPriceNote] = useState('');
  const [heroImageId, setHeroImageId] = useState<string | null>(null);
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminExperience[] }>('/admin/experiences');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSlug('');
    setSubtitle('');
    setCategory('EXPERIENCE');
    setSummary('');
    setDescriptionMarkdown('');
    setDurationLabel('');
    setPriceNote('');
    setHeroImageId(null);
    setHeroImageUrl('');
    setIsPublished(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminExperience) => {
    setEditing(item);
    setTitle(item.title);
    setSlug(item.slug);
    setSubtitle(item.subtitle || '');
    setCategory(item.category);
    setSummary(item.summary);
    setDescriptionMarkdown(item.descriptionMarkdown);
    setDurationLabel(item.durationLabel || '');
    setPriceNote(item.priceNote || '');
    setHeroImageId(item.heroImageId ?? item.heroImage?.id ?? null);
    setHeroImageUrl(item.heroImage?.storagePath || '');
    setIsPublished(item.isPublished ?? true);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        slug: slug.trim() || slugify(title),
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        category,
        summary: summary.trim(),
        descriptionMarkdown: descriptionMarkdown.trim() || summary.trim(),
        durationLabel: durationLabel.trim() || null,
        priceNote: priceNote.trim() || null,
        heroImageId,
        isPublished,
      };
      if (editing) {
        await adminFetch(`/admin/experiences/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/experiences', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (item: AdminExperience) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    await adminFetch(`/admin/experiences/${item.id}`, { method: 'DELETE' });
    await load();
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setItems(next);
    await adminFetch('/admin/experiences/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids: next.map((i) => i.id) }),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-muted)]">
          Manage dining spaces, tea lounges, guided hikes, and curated guest experiences shown on /experiences.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Add Experience
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4"
          >
            <div className="flex items-center gap-4">
              <img
                src={item.heroImage?.storagePath || '/images/seed/experiences-hero.webp'}
                alt={item.title}
                className="h-16 w-24 shrink-0 rounded-[10px] object-cover"
              />
              <div className="space-y-0.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold">
                    {item.category}
                  </span>
                  {item.isPublished === false && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="font-display text-lg">{item.title}</p>
                <p className="line-clamp-1 text-[var(--ink-muted)]">{item.summary}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => void move(idx, -1)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => void move(idx, 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEdit(item)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 text-xs font-semibold"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(item)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--status-unavailable)]/40 text-[var(--status-unavailable)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <PortalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit — ${editing.title}` : 'Add Experience or Facility'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">Title *</span>
              <input
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!editing) setSlug(slugify(e.target.value));
                }}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'FACILITY' | 'EXPERIENCE')}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="EXPERIENCE">EXPERIENCE</option>
                <option value="FACILITY">FACILITY</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL Slug *</span>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Subtitle</span>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Duration / Hours</span>
              <input
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder="e.g. Daily 07:00 – 22:00"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Price Note</span>
              <input
                value={priceNote}
                onChange={(e) => setPriceNote(e.target.value)}
                placeholder="e.g. USD 20 / LKR 5,000 per guest"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>

          <ImageSlotPicker
            label="Cover Photograph"
            imageUrl={heroImageUrl}
            imageAlt={title}
            onChange={({ id, url }) => {
              setHeroImageId(id);
              setHeroImageUrl(url);
            }}
            onClear={() => {
              setHeroImageId(null);
              setHeroImageUrl('');
            }}
          />

          <label className="block space-y-1">
            <span className="font-semibold">Short Summary *</span>
            <textarea
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Full Description *</span>
            <textarea
              required
              rows={5}
              value={descriptionMarkdown}
              onChange={(e) => setDescriptionMarkdown(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Published on live website
          </label>

          {error && <p className="text-[var(--status-unavailable)]">{error}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {editing ? 'Save Changes Live' : 'Create Experience'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}

/* ============================================================================
 * 3. NEARBY KANDY ATTRACTIONS MANAGER
 * ========================================================================== */
export function AdminAttractionsManager() {
  const [items, setItems] = useState<AdminAttraction[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAttraction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [distanceKm, setDistanceKm] = useState('4.0');
  const [driveTimeLabel, setDriveTimeLabel] = useState('');
  const [description, setDescription] = useState('');
  const [imageId, setImageId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminAttraction[] }>('/admin/attractions');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDistanceKm('4.0');
    setDriveTimeLabel('15 min drive');
    setDescription('');
    setImageId(null);
    setImageUrl('');
    setIsPublished(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminAttraction) => {
    setEditing(item);
    setName(item.name);
    setDistanceKm(String(item.distanceKm));
    setDriveTimeLabel(item.driveTimeLabel);
    setDescription(item.description);
    setImageId(item.imageId ?? item.image?.id ?? null);
    setImageUrl(item.image?.storagePath || '');
    setIsPublished(item.isPublished ?? true);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        distanceKm: Number(distanceKm) || 0,
        driveTimeLabel: driveTimeLabel.trim(),
        description: description.trim(),
        imageId,
        isPublished,
      };
      if (editing) {
        await adminFetch(`/admin/attractions/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/attractions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (item: AdminAttraction) => {
    if (!window.confirm(`Delete nearby landmark "${item.name}"?`)) return;
    await adminFetch(`/admin/attractions/${item.id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-muted)]">
          Manage nearby Kandy landmarks and distances shown in &ldquo;Beyond the Sanctuary&rdquo;.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Add Landmark
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((att) => (
          <div
            key={att.id}
            className="overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)]"
          >
            <img
              src={att.image?.storagePath || '/images/seed/kandy-temple.webp'}
              alt={att.name}
              className="h-32 w-full object-cover"
            />
            <div className="space-y-2 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--accent-primary)]">
                  {att.distanceKm} km · {att.driveTimeLabel}
                </span>
              </div>
              <p className="font-display text-xl">{att.name}</p>
              <p className="line-clamp-2 text-[var(--ink-muted)]">{att.description}</p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openEdit(att)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 font-semibold"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(att)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--status-unavailable)]/40 px-3 py-1.5 font-semibold text-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <PortalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Landmark — ${editing.name}` : 'Add Kandy Landmark'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Landmark Name *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Distance (km) *</span>
              <input
                type="number"
                step="0.1"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Drive / Walk Time *</span>
              <input
                required
                value={driveTimeLabel}
                onChange={(e) => setDriveTimeLabel(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <ImageSlotPicker
            label="Landmark Photo"
            imageUrl={imageUrl}
            imageAlt={name}
            onChange={({ id, url }) => {
              setImageId(id);
              setImageUrl(url);
            }}
            onClear={() => {
              setImageId(null);
              setImageUrl('');
            }}
          />
          <label className="block space-y-1">
            <span className="font-semibold">Description *</span>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Published on live website
          </label>
          {error && <p className="text-[var(--status-unavailable)]">{error}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {editing ? 'Save Changes Live' : 'Create Landmark'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}

/* ============================================================================
 * 4. TESTIMONIALS / GUEST REVIEWS MANAGER
 * ========================================================================== */
export function AdminTestimonialsManager() {
  const [items, setItems] = useState<AdminTestimonial[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminTestimonial | null>(null);
  const [guestName, setGuestName] = useState('');
  const [originCountry, setOriginCountry] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Direct');
  const [roomLabel, setRoomLabel] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminTestimonial[] }>('/admin/testimonials');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setGuestName('');
    setOriginCountry('');
    setSourceLabel('Direct');
    setRoomLabel('');
    setRating(5);
    setQuote('');
    setAvatarMediaId(null);
    setAvatarUrl('');
    setIsPublished(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (t: AdminTestimonial) => {
    setEditing(t);
    setGuestName(t.guestName);
    setOriginCountry(t.originCountry);
    setSourceLabel(t.sourceLabel);
    setRoomLabel(t.roomLabel || '');
    setRating(t.rating);
    setQuote(t.quote);
    setAvatarMediaId(t.avatarMedia?.id ?? null);
    setAvatarUrl(t.avatarMedia?.storagePath ?? '');
    setIsPublished(t.isPublished ?? true);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        guestName: guestName.trim(),
        originCountry: originCountry.trim(),
        sourceLabel: sourceLabel.trim(),
        roomLabel: roomLabel.trim() || null,
        rating: Number(rating),
        quote: quote.trim(),
        avatarMediaId: avatarMediaId || null,
        isPublished,
      };
      if (editing) {
        await adminFetch(`/admin/testimonials/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/testimonials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (t: AdminTestimonial) => {
    if (!window.confirm(`Delete review by ${t.guestName}?`)) return;
    await adminFetch(`/admin/testimonials/${t.id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-muted)]">
          Manage guest reviews &amp; circular showcase photos shown in the Guest Book on Home and
          Rooms pages.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Add Guest Review
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((t) => (
          <div
            key={t.id}
            className="space-y-2 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--accent-primary)]">
                {'★'.repeat(t.rating)} · {t.sourceLabel}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 font-semibold"
                >
                  <Edit3 className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(t)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--status-unavailable)]/40 px-2.5 py-1 font-semibold text-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="flex items-start gap-3">
              {t.avatarMedia?.storagePath && (
                <img
                  src={t.avatarMedia.storagePath}
                  alt={t.roomLabel || t.guestName}
                  className="h-12 w-12 shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
                />
              )}
              <div className="space-y-1">
                <p className="italic text-[var(--surface-inverse)]">&ldquo;{t.quote}&rdquo;</p>
                <p className="text-[var(--ink-muted)]">
                  — <strong>{t.guestName}</strong> ({t.originCountry})
                  {t.roomLabel ? ` · ${t.roomLabel}` : ''}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <PortalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Guest Review' : 'Add Guest Review'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">Guest Name *</span>
              <input
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Origin Country *</span>
              <input
                required
                value={originCountry}
                onChange={(e) => setOriginCountry(e.target.value)}
                placeholder="e.g. United Kingdom"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Source *</span>
              <input
                required
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Direct / Booking.com / Google"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Rating (1–5)</span>
              <input
                type="number"
                min={1}
                max={5}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Room Stayed (Optional)</span>
            <input
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Guest Quote *</span>
            <textarea
              required
              rows={4}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <ImageSlotPicker
            label="Circular Guest Book Photo (Optional — room or stay photo)"
            imageUrl={avatarUrl}
            imageAlt={roomLabel || guestName || 'Guest stay'}
            onChange={(asset) => {
              setAvatarMediaId(asset.id);
              setAvatarUrl(asset.url);
            }}
            onClear={() => {
              setAvatarMediaId(null);
              setAvatarUrl('');
            }}
          />
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Published on live website
          </label>
          {error && <p className="text-[var(--status-unavailable)]">{error}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {editing ? 'Save Review Live' : 'Publish Review'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}

/* ============================================================================
 * 5. FAQS MANAGER
 * ========================================================================== */
export function AdminFaqsManager() {
  const [items, setItems] = useState<AdminFaq[]>([]);
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'HOME' | 'BOOKING' | 'CONTACT'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminFaq | null>(null);
  const [pageScope, setPageScope] = useState<'HOME' | 'BOOKING' | 'CONTACT'>('HOME');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminFaq[] }>('/admin/faqs');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setPageScope(scopeFilter === 'ALL' ? 'HOME' : scopeFilter);
    setQuestion('');
    setAnswer('');
    setIsPublished(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (f: AdminFaq) => {
    setEditing(f);
    setPageScope(f.pageScope);
    setQuestion(f.question);
    setAnswer(f.answer);
    setIsPublished(f.isPublished ?? true);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        pageScope,
        question: question.trim(),
        answer: answer.trim(),
        isPublished,
      };
      if (editing) {
        await adminFetch(`/admin/faqs/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/faqs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (f: AdminFaq) => {
    if (!window.confirm('Delete this FAQ item?')) return;
    await adminFetch(`/admin/faqs/${f.id}`, { method: 'DELETE' });
    await load();
  };

  const filtered =
    scopeFilter === 'ALL' ? items : items.filter((f) => f.pageScope === scopeFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'HOME', 'BOOKING', 'CONTACT'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScopeFilter(sc)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                scopeFilter === sc
                  ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Add FAQ
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((f) => (
          <div
            key={f.id}
            className="space-y-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold">
                  {f.pageScope} PAGE
                </span>
                <p className="mt-1.5 text-sm font-semibold">{f.question}</p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(f)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 font-semibold"
                >
                  <Edit3 className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(f)}
                  className="inline-flex items-center justify-center rounded-full border border-[var(--status-unavailable)]/40 p-1.5 text-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <p className="text-[var(--ink-muted)]">{f.answer}</p>
          </div>
        ))}
      </div>

      <PortalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit FAQ' : 'Add FAQ'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Where to show this FAQ</span>
            <select
              value={pageScope}
              onChange={(e) => setPageScope(e.target.value as 'HOME' | 'BOOKING' | 'CONTACT')}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            >
              <option value="HOME">Home Page</option>
              <option value="BOOKING">Booking Page (/book)</option>
              <option value="CONTACT">Contact Page (/contact)</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Question *</span>
            <input
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Answer *</span>
            <textarea
              required
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Published on live website
          </label>
          {error && <p className="text-[var(--status-unavailable)]">{error}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {editing ? 'Save FAQ Live' : 'Create FAQ'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}

/* ============================================================================
 * 6. MEDIA LIBRARY MANAGER (Browse all uploads, edit alt text, delete permanently)
 * ========================================================================== */
export function AdminMediaLibraryManager() {
  const { user } = useAdminUser();
  const isOwner = user?.role === 'SUPER_ADMIN';
  const [items, setItems] = useState<MediaAssetDto[]>([]);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: MediaAssetDto[] }>('/admin/media?limit=100');
    const list = res.items ?? [];
    setItems(list);
    const map: Record<string, string> = {};
    for (const m of list) map[m.id] = m.altText || '';
    setAlts(map);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const saveAlt = async (id: string) => {
    setError(null);
    await adminFetch(`/admin/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ altText: alts[id] ?? '' }),
    });
    setSavedId(id);
    setTimeout(() => setSavedId(null), 1500);
    await load();
  };

  const remove = async (id: string) => {
    if (!window.confirm('Permanently delete this image from the server? Any page using it will lose this photo.')) return;
    setError(null);
    try {
      await adminFetch(`/admin/media/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-muted)]">
          All uploaded hotel photographs ({items.length}). Photos uploaded here can be reused across rooms, pages, experiences, and the gallery.
        </p>
        <MediaUploader
          label="Upload Photos to Library"
          onUploaded={() => void load()}
        />
      </div>

      {error && (
        <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 px-3 py-2 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map((m) => (
          <div
            key={m.id}
            className="overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)]"
          >
            <div className="relative h-36 bg-[var(--surface-inverse)]">
              <img
                src={m.thumbPath || m.storagePath}
                alt={m.altText || 'Media asset'}
                className="h-full w-full object-cover"
              />
              {isOwner && (
                <button
                  type="button"
                  onClick={() => void remove(m.id)}
                  title="Permanently delete photo"
                  className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-inverse)]/80 text-white hover:bg-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-2 p-3 text-xs">
              <div className="flex gap-1.5">
                <input
                  value={alts[m.id] ?? ''}
                  onChange={(e) => setAlts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  placeholder="Photo description / alt text"
                  className="min-w-0 flex-1 rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-1.5 text-[11px] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void saveAlt(m.id)}
                  className="rounded-[8px] bg-[var(--accent-primary)] px-2.5 text-white"
                  title="Save alt text"
                >
                  {savedId === m.id ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                </button>
              </div>
              <p className="truncate text-[10px] text-[var(--ink-muted)]">
                {m.width && m.height ? `${m.width}×${m.height} · ` : ''}
                {m.storagePath}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
