'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, FolderOpen, Search, Trash2, X } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { MediaUploader } from '@/components/admin/MediaUploader';
import { PortalModal } from '@/components/ui/PortalModal';
import type { MediaAssetDto } from '@/lib/types';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  multiple?: boolean;
  selectedIds?: string[];
  onSelect?: (asset: MediaAssetDto) => void;
  onSelectMultiple?: (assets: MediaAssetDto[]) => void;
}

export function MediaPickerModal({
  open,
  onClose,
  title = 'Choose Photo from Media Library',
  multiple = false,
  selectedIds = [],
  onSelect,
  onSelectMultiple,
}: MediaPickerModalProps) {
  const { user } = useAdminUser();
  const isOwner = user?.role === 'SUPER_ADMIN';

  const [items, setItems] = useState<MediaAssetDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ items: MediaAssetDto[] }>('/admin/media?limit=100');
      setItems(res.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load media library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setPickedIds([]);
      void load();
    }
  }, [open, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        (item.altText || '').toLowerCase().includes(q) ||
        item.storagePath.toLowerCase().includes(q),
    );
  }, [items, query]);

  const togglePick = (asset: MediaAssetDto) => {
    if (!multiple) {
      onSelect?.(asset);
      onClose();
      return;
    }
    setPickedIds((prev) =>
      prev.includes(asset.id) ? prev.filter((id) => id !== asset.id) : [...prev, asset.id],
    );
  };

  const confirmMulti = () => {
    const chosen = items.filter((i) => pickedIds.includes(i.id));
    onSelectMultiple?.(chosen);
    onClose();
  };

  const handleDeleteAsset = async (asset: MediaAssetDto) => {
    setError(null);
    setDeletingId(asset.id);
    try {
      await adminFetch(`/admin/media/${asset.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== asset.id));
      setPickedIds((prev) => prev.filter((id) => id !== asset.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete photo');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <PortalModal open={open} onClose={onClose} title={title} maxWidthClass="max-w-4xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search photos by caption or filename..."
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] py-2.5 pr-4 pl-10 text-xs outline-none"
            />
          </div>
          <MediaUploader
            label="Upload New Photo(s)"
            onUploaded={(asset) => {
              setItems((prev) => [asset, ...prev]);
              if (!multiple) {
                onSelect?.(asset);
                onClose();
              } else {
                setPickedIds((prev) => [...prev, asset.id]);
              }
            }}
          />
        </div>

        {error && (
          <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 px-3 py-2 text-xs text-[var(--status-unavailable)]">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-12 text-center text-xs text-[var(--ink-muted)]">
            Loading photo library...
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-xs text-[var(--ink-muted)]">
            No matching photos yet. Tap &ldquo;Upload New Photo(s)&rdquo; above.
          </p>
        ) : (
          <div className="grid max-h-[54vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {filtered.map((asset) => {
              const isSelected = pickedIds.includes(asset.id);
              const alreadyUsed = selectedIds.includes(asset.id);
              return (
                <div
                  key={asset.id}
                  className={`group relative overflow-hidden rounded-[14px] border transition ${
                    isSelected
                      ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40'
                      : 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => togglePick(asset)}
                    className="block w-full text-left"
                  >
                    <img
                      src={asset.thumbPath || asset.storagePath}
                      alt={asset.altText || 'Hotel photo'}
                      className="h-32 w-full object-cover"
                    />
                    <div className="bg-[var(--surface-raised)] p-2">
                      <p className="line-clamp-1 text-[11px] font-medium text-[var(--surface-inverse)]">
                        {asset.altText || asset.storagePath.split('/').pop()}
                      </p>
                      {alreadyUsed && (
                        <p className="text-[10px] font-semibold text-[var(--status-available)]">
                          Currently attached
                        </p>
                      )}
                    </div>
                  </button>

                  {isSelected && (
                    <span className="pointer-events-none absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-primary)] text-white shadow">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      disabled={deletingId === asset.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm('Permanently delete this photo from the Media Library?')) {
                          void handleDeleteAsset(asset);
                        }
                      }}
                      title="Delete from Media Library"
                      className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-inverse)]/80 text-white opacity-90 transition hover:bg-[var(--status-unavailable)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {multiple && (
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
            <p className="text-xs text-[var(--ink-muted)]">
              {pickedIds.length} photo(s) selected
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pickedIds.length === 0}
                onClick={confirmMulti}
                className="rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)] disabled:opacity-40"
              >
                Add Selected ({pickedIds.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </PortalModal>
  );
}

interface ImageSlotPickerProps {
  label: string;
  imageUrl: string;
  imageAlt?: string;
  onChange: (asset: { id: string; url: string; alt: string }) => void;
  onClear?: () => void;
}

export function ImageSlotPicker({
  label,
  imageUrl,
  imageAlt,
  onChange,
  onClear,
}: ImageSlotPickerProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="space-y-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {label}
        </span>
        {onClear && imageUrl && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--status-unavailable)]"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-tint)]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={imageAlt || label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--ink-muted)]">
              No photo
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent-primary)]"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Choose from Library
          </button>
          <MediaUploader
            label="Upload Photo"
            onUploaded={(asset) =>
              onChange({
                id: asset.id,
                url: asset.storagePath,
                alt: asset.altText || imageAlt || label,
              })
            }
          />
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Select Photo — ${label}`}
        onSelect={(asset) =>
          onChange({
            id: asset.id,
            url: asset.storagePath,
            alt: asset.altText || imageAlt || label,
          })
        }
      />
    </div>
  );
}
