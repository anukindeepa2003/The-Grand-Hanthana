'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  DollarSign,
  Edit3,
  FolderOpen,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { MediaUploader } from '@/components/admin/MediaUploader';
import { MediaPickerModal } from '@/components/admin/MediaPickerModal';
import { PortalModal } from '@/components/ui/PortalModal';
import type { MealPlanDto, MediaAssetDto } from '@/lib/types';

interface AdminUnit {
  id: string;
  unitCode: string;
  displayName: string;
  floorLabel: string | null;
  notes: string | null;
  isActive: boolean;
  directBookingPaused: boolean;
  icalExportFeeds?: Array<{ id: string; channelLabel: string; exportToken: string }>;
  exportFeeds?: Array<{ id: string; channelLabel: string; exportToken: string }>;
}

interface AdminRoom {
  id: string;
  slug: string;
  name: string;
  badgeLabel: string;
  shortDescription: string;
  fullDescription: string;
  sizeSqm: number;
  bedConfig: string;
  viewLabel: string;
  amenitiesJson: Array<{ iconKey: string; label: string }>;
  includedPerksJson: string[];
  intlBaseRateUsd: number;
  intlBaseGuests: number;
  intlMaxGuests: number;
  intlExtraGuestRateUsd: number;
  intlDefaultMealPlanId?: string | null;
  localBaseRateLkr: number;
  localBaseGuests: number;
  localMaxGuests: number;
  localExtraGuestRateLkr: number;
  localDefaultMealPlanId?: string | null;
  bookingComUrl: string | null;
  otaToggleEnabled: boolean;
  isPublished: boolean;
  featuredImageId: string | null;
  featuredImage?: MediaAssetDto | null;
  galleryImageIds: string[];
  galleryImages?: MediaAssetDto[];
  units: AdminUnit[];
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export default function AdminRoomsPage() {
  const { user } = useAdminUser();
  const isOwner = user?.role === 'SUPER_ADMIN';

  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlanDto[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newUnitCode, setNewUnitCode] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  // Media Picker Modal state for a specific room
  const [libraryRoom, setLibraryRoom] = useState<AdminRoom | null>(null);

  // Edit Room Content Modal
  const [contentRoom, setContentRoom] = useState<AdminRoom | null>(null);
  const [cName, setCName] = useState('');
  const [cBadge, setCBadge] = useState('ROOM');
  const [cShort, setCShort] = useState('');
  const [cFull, setCFull] = useState('');
  const [cSize, setCSize] = useState(30);
  const [cBed, setCBed] = useState('');
  const [cView, setCView] = useState('');
  const [cAmenitiesText, setCAmenitiesText] = useState('');
  const [cPerksText, setCPerksText] = useState('');
  const [cPublished, setCPublished] = useState(true);

  // Edit Room Rates Modal (Owner)
  const [ratesRoom, setRatesRoom] = useState<AdminRoom | null>(null);
  const [rIntlRate, setRIntlRate] = useState(80);
  const [rIntlBase, setRIntlBase] = useState(2);
  const [rIntlMax, setRIntlMax] = useState(3);
  const [rIntlExtra, setRIntlExtra] = useState(20);
  const [rIntlMp, setRIntlMp] = useState('');
  const [rLocalRate, setRLocalRate] = useState(22000);
  const [rLocalBase, setRLocalBase] = useState(2);
  const [rLocalMax, setRLocalMax] = useState(3);
  const [rLocalExtra, setRLocalExtra] = useState(3500);
  const [rLocalMp, setRLocalMp] = useState('');
  const [rBookingUrl, setRBookingUrl] = useState('');
  const [rOtaToggle, setROtaToggle] = useState(true);

  // Create New Room Category Modal (Owner)
  const [createOpen, setCreateOpen] = useState(false);
  const [nName, setNName] = useState('');
  const [nSlug, setNSlug] = useState('');
  const [nBadge, setNBadge] = useState('ROOM');
  const [nSize, setNSize] = useState(32);
  const [nBed, setNBed] = useState('1 Queen Bed');
  const [nView, setNView] = useState('Mountain View');
  const [nShort, setNShort] = useState('');
  const [nIntlRate, setNIntlRate] = useState(80);
  const [nLocalRate, setNLocalRate] = useState(22000);

  // Edit Physical Unit Modal
  const [editUnit, setEditUnit] = useState<AdminUnit | null>(null);
  const [uDisplayName, setUDisplayName] = useState('');
  const [uFloor, setUFloor] = useState('');
  const [uNotes, setUNotes] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uPaused, setUPaused] = useState(false);

  const load = useCallback(async () => {
    const [rmRes, mpRes] = await Promise.all([
      adminFetch<{ items: AdminRoom[] }>('/admin/rooms'),
      isOwner
        ? adminFetch<{ items: MealPlanDto[] }>('/admin/meal-plans').catch(() => ({ items: [] }))
        : Promise.resolve({ items: [] as MealPlanDto[] }),
    ]);
    setRooms(rmRes.items ?? []);
    setMealPlans(mpRes.items ?? []);
  }, [isOwner]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const saveRoomPhotos = async (
    room: AdminRoom,
    featuredImageId: string | null,
    galleryImageIds: string[],
  ) => {
    setError(null);
    try {
      await adminFetch(`/admin/rooms/${room.id}/content`, {
        method: 'PATCH',
        body: JSON.stringify({
          featuredImageId,
          galleryImageIds: Array.from(new Set(galleryImageIds)).filter(
            (id) => id !== featuredImageId,
          ),
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update room photos');
    }
  };

  const getRoomPhotoList = (room: AdminRoom): MediaAssetDto[] => {
    const list: MediaAssetDto[] = [];
    if (room.featuredImage) list.push(room.featuredImage);
    for (const g of room.galleryImages ?? []) {
      if (!list.some((x) => x.id === g.id)) list.push(g);
    }
    return list;
  };

  const handleSetMainPhoto = async (room: AdminRoom, photoId: string) => {
    const allIds = getRoomPhotoList(room).map((p) => p.id);
    const remaining = allIds.filter((id) => id !== photoId);
    await saveRoomPhotos(room, photoId, remaining);
  };

  const handleRemovePhoto = async (room: AdminRoom, photoId: string) => {
    if (!window.confirm('Remove this photo from this room?')) return;
    const allIds = getRoomPhotoList(room)
      .map((p) => p.id)
      .filter((id) => id !== photoId);
    const nextFeatured =
      room.featuredImage?.id === photoId ? (allIds[0] ?? null) : (room.featuredImage?.id ?? null);
    const nextGallery = allIds.filter((id) => id !== nextFeatured);
    await saveRoomPhotos(room, nextFeatured, nextGallery);
  };

  const handleReorderPhoto = async (room: AdminRoom, photoId: string, dir: -1 | 1) => {
    const allIds = getRoomPhotoList(room).map((p) => p.id);
    const idx = allIds.indexOf(photoId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= allIds.length) return;
    const next = [...allIds];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    await saveRoomPhotos(room, next[0] ?? null, next.slice(1));
  };

  const handleAddPhotosToRoom = async (room: AdminRoom, addedIds: string[]) => {
    const currentFeatured = room.featuredImage?.id ?? null;
    const currentGallery = (room.galleryImages ?? []).map((g) => g.id);
    if (!currentFeatured && addedIds.length > 0) {
      await saveRoomPhotos(room, addedIds[0], [...currentGallery, ...addedIds.slice(1)]);
    } else {
      await saveRoomPhotos(room, currentFeatured, [...currentGallery, ...addedIds]);
    }
  };

  const openContentModal = (room: AdminRoom) => {
    setContentRoom(room);
    setCName(room.name);
    setCBadge(room.badgeLabel);
    setCShort(room.shortDescription);
    setCFull(room.fullDescription);
    setCSize(room.sizeSqm);
    setCBed(room.bedConfig);
    setCView(room.viewLabel);
    setCAmenitiesText((room.amenitiesJson ?? []).map((a) => a.label).join('\n'));
    setCPerksText((room.includedPerksJson ?? []).join('\n'));
    setCPublished(room.isPublished);
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentRoom) return;
    setError(null);
    const amenitiesJson = cAmenitiesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((label) => ({ iconKey: 'sparkles', label }));
    const includedPerksJson = cPerksText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    try {
      await adminFetch(`/admin/rooms/${contentRoom.id}/content`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: cName.trim(),
          badgeLabel: cBadge.trim(),
          shortDescription: cShort.trim(),
          fullDescription: cFull.trim(),
          sizeSqm: Number(cSize) || 25,
          bedConfig: cBed.trim(),
          viewLabel: cView.trim(),
          amenitiesJson,
          includedPerksJson,
          isPublished: cPublished,
        }),
      });
      setContentRoom(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update room details');
    }
  };

  const openRatesModal = (room: AdminRoom) => {
    setRatesRoom(room);
    setRIntlRate(room.intlBaseRateUsd);
    setRIntlBase(room.intlBaseGuests);
    setRIntlMax(room.intlMaxGuests);
    setRIntlExtra(room.intlExtraGuestRateUsd);
    setRIntlMp(room.intlDefaultMealPlanId || '');
    setRLocalRate(room.localBaseRateLkr);
    setRLocalBase(room.localBaseGuests);
    setRLocalMax(room.localMaxGuests);
    setRLocalExtra(room.localExtraGuestRateLkr);
    setRLocalMp(room.localDefaultMealPlanId || '');
    setRBookingUrl(room.bookingComUrl || '');
    setROtaToggle(room.otaToggleEnabled);
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratesRoom) return;
    setError(null);
    try {
      await adminFetch(`/admin/rooms/${ratesRoom.id}/rates`, {
        method: 'PATCH',
        body: JSON.stringify({
          intlBaseRateUsd: Number(rIntlRate),
          intlBaseGuests: Number(rIntlBase),
          intlMaxGuests: Number(rIntlMax),
          intlExtraGuestRateUsd: Number(rIntlExtra),
          intlDefaultMealPlanId: rIntlMp || null,
          localBaseRateLkr: Number(rLocalRate),
          localBaseGuests: Number(rLocalBase),
          localMaxGuests: Number(rLocalMax),
          localExtraGuestRateLkr: Number(rLocalExtra),
          localDefaultMealPlanId: rLocalMp || null,
          bookingComUrl: rBookingUrl.trim() || null,
          otaToggleEnabled: rOtaToggle,
        }),
      });
      setRatesRoom(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update room rates');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await adminFetch('/admin/rooms', {
        method: 'POST',
        body: JSON.stringify({
          slug: nSlug.trim() || slugify(nName),
          name: nName.trim(),
          badgeLabel: nBadge.trim() || 'ROOM',
          shortDescription: nShort.trim() || 'Serene hilltop room overlooking Hanthana.',
          fullDescription: nShort.trim() || 'Serene hilltop room overlooking Hanthana.',
          sizeSqm: Number(nSize) || 32,
          bedConfig: nBed.trim() || '1 Queen Bed',
          viewLabel: nView.trim() || 'Mountain View',
          amenitiesJson: [{ iconKey: 'wifi', label: 'High-Speed Wi-Fi' }],
          includedPerksJson: ['Ceylon Welcome Drink'],
          intlBaseRateUsd: Number(nIntlRate) || 80,
          intlBaseGuests: 2,
          intlMaxGuests: 3,
          intlExtraGuestRateUsd: 20,
          localBaseRateLkr: Number(nLocalRate) || 22000,
          localBaseGuests: 2,
          localMaxGuests: 3,
          localExtraGuestRateLkr: 3500,
          otaToggleEnabled: true,
          isPublished: true,
        }),
      });
      setCreateOpen(false);
      setNName('');
      setNSlug('');
      setNShort('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room category');
    }
  };

  const handleDeleteRoom = async (room: AdminRoom) => {
    if (!window.confirm(`Delete room category "${room.name}"? This cannot be undone.`)) return;
    setError(null);
    try {
      await adminFetch(`/admin/rooms/${room.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete room category');
    }
  };

  const copyIcal = (unitId: string, token: string) => {
    const url = `${window.location.origin}/api/ical/export/${unitId}/${token}.ics`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(unitId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const addUnit = async (categoryId: string) => {
    const code = (newUnitCode[categoryId] || '').trim();
    if (!code) return;
    setError(null);
    try {
      await adminFetch(`/admin/rooms/${categoryId}/units`, {
        method: 'POST',
        body: JSON.stringify({ unitCode: code, displayName: code, isActive: true }),
      });
      setNewUnitCode((prev) => ({ ...prev, [categoryId]: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add unit');
    }
  };

  const openUnitModal = (u: AdminUnit) => {
    setEditUnit(u);
    setUDisplayName(u.displayName);
    setUFloor(u.floorLabel || '');
    setUNotes(u.notes || '');
    setUActive(u.isActive);
    setUPaused(u.directBookingPaused);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUnit) return;
    setError(null);
    try {
      await adminFetch(`/admin/units/${editUnit.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: uDisplayName.trim(),
          floorLabel: uFloor.trim() || null,
          notes: uNotes.trim() || null,
          isActive: uActive,
          directBookingPaused: uPaused,
        }),
      });
      setEditUnit(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update unit');
    }
  };

  const handleDeleteUnit = async (u: AdminUnit) => {
    if (!window.confirm(`Delete physical room unit "${u.unitCode}"?`)) return;
    setError(null);
    try {
      await adminFetch(`/admin/units/${u.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete unit');
    }
  };

  const toggleOta = async (room: AdminRoom) => {
    await adminFetch(`/admin/rooms/${room.id}/rates`, {
      method: 'PATCH',
      body: JSON.stringify({ otaToggleEnabled: !room.otaToggleEnabled }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Inventory &amp; Photos</p>
          <h1 className="font-display text-3xl">Room Categories &amp; Physical Units</h1>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            <Plus className="h-4 w-4" /> Add Room Category
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-[12px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      <div className="space-y-6">
        {rooms.map((room) => {
          const allPhotos = getRoomPhotoList(room);
          return (
            <div
              key={room.id}
              className="space-y-5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5"
            >
              {/* Room Header + Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl">{room.name}</h2>
                    <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                      {room.badgeLabel}
                    </span>
                    {!room.isPublished && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 uppercase">
                        Draft / Hidden
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    /{room.slug} · {room.sizeSqm} m² · {room.bedConfig} · Intl ${room.intlBaseRateUsd} · SL LKR{' '}
                    {room.localBaseRateLkr.toLocaleString('en-US')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openContentModal(room)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-1.5 text-xs font-semibold hover:border-[var(--accent-primary)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit Details
                  </button>

                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => openRatesModal(room)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-1.5 text-xs font-semibold hover:border-[var(--accent-primary)]"
                      >
                        <DollarSign className="h-3.5 w-3.5" /> Rates &amp; Guests
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleOta(room)}
                        className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                          room.otaToggleEnabled
                            ? 'bg-[var(--status-available)]/15 text-[var(--status-available)]'
                            : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                        }`}
                      >
                        Booking.com: {room.otaToggleEnabled ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteRoom(room)}
                        title="Delete room category"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--status-unavailable)]/40 text-[var(--status-unavailable)] hover:bg-[var(--status-unavailable)]/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* VISUAL ROOM PHOTO MANAGER */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Room Photos ({allPhotos.length}) — First photo is the Main Cover
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLibraryRoom(room)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent-primary)]"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Pick from Library
                    </button>
                    <MediaUploader
                      label="Upload Photo(s)"
                      onUploaded={(asset) => void handleAddPhotosToRoom(room, [asset.id])}
                    />
                  </div>
                </div>

                {allPhotos.length === 0 ? (
                  <p className="rounded-[12px] border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--ink-muted)]">
                    No photos attached yet. Upload photos or pick from your Media Library above.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                    {allPhotos.map((photo, idx) => {
                      const isMain = photo.id === room.featuredImage?.id || idx === 0;
                      return (
                        <div
                          key={photo.id}
                          className={`group relative overflow-hidden rounded-[12px] border ${
                            isMain
                              ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/30'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <img
                            src={photo.thumbPath || photo.storagePath}
                            alt={photo.altText || room.name}
                            className="h-28 w-full object-cover"
                          />

                          {isMain && (
                            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-bold text-white shadow">
                              <Star className="h-2.5 w-2.5" fill="currentColor" /> MAIN
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleRemovePhoto(room, photo.id)}
                            title="Remove photo from room"
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-inverse)]/80 text-white hover:bg-[var(--status-unavailable)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>

                          <div className="flex items-center justify-between gap-1 bg-[var(--surface-canvas)] p-1.5">
                            {!isMain ? (
                              <button
                                type="button"
                                onClick={() => void handleSetMainPhoto(room, photo.id)}
                                className="rounded-full bg-[var(--surface-tint)] px-2 py-1 text-[10px] font-semibold text-[var(--surface-inverse)] hover:bg-[var(--accent-primary)] hover:text-white"
                              >
                                Set Main
                              </button>
                            ) : (
                              <span className="px-1 text-[10px] font-semibold text-[var(--accent-primary)]">
                                Cover
                              </span>
                            )}
                            <div className="flex gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => void handleReorderPhoto(room, photo.id, -1)}
                                title="Move left"
                                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === allPhotos.length - 1}
                                onClick={() => void handleReorderPhoto(room, photo.id, 1)}
                                title="Move right"
                                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-30"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* PHYSICAL UNITS & 1-TAP COPY ICAL */}
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                <p className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  Physical Room Units ({room.units.length})
                </p>
                {room.units.map((u) => {
                  const defaultFeed = (u.icalExportFeeds ?? u.exportFeeds)?.[0];
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--surface-canvas)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{u.unitCode}</span>
                        <span className="text-[var(--ink-muted)]">({u.displayName})</span>
                        {u.floorLabel && (
                          <span className="rounded bg-[var(--surface-tint)] px-2 py-0.5 text-[10px]">
                            {u.floorLabel}
                          </span>
                        )}
                        {!u.isActive && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Inactive
                          </span>
                        )}
                        {u.directBookingPaused && (
                          <span className="rounded bg-[var(--status-unavailable)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--status-unavailable)]">
                            Paused by Sync Fallback
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {defaultFeed && (
                          <button
                            type="button"
                            onClick={() => copyIcal(u.id, defaultFeed.exportToken)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3 py-1 font-semibold"
                          >
                            {copiedId === u.id ? (
                              <Check className="h-3.5 w-3.5 text-[var(--status-available)]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedId === u.id ? 'Copied!' : 'Copy .ics'}
                          </button>
                        )}
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => openUnitModal(u)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3 py-1 font-semibold"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteUnit(u)}
                              title="Delete unit"
                              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--status-unavailable)]/40 text-[var(--status-unavailable)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isOwner && (
                  <div className="flex gap-2 pt-2">
                    <input
                      value={newUnitCode[room.id] ?? ''}
                      onChange={(e) =>
                        setNewUnitCode((prev) => ({ ...prev, [room.id]: e.target.value }))
                      }
                      placeholder="New unit code (e.g. DLX-102)"
                      className="flex-1 rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void addUnit(room.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--surface-inverse)] px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Unit
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Media Library Picker for Room Photos */}
      <MediaPickerModal
        open={Boolean(libraryRoom)}
        onClose={() => setLibraryRoom(null)}
        title={libraryRoom ? `Add Photos to ${libraryRoom.name}` : 'Pick Room Photos'}
        multiple
        selectedIds={libraryRoom ? getRoomPhotoList(libraryRoom).map((p) => p.id) : []}
        onSelectMultiple={(assets) => {
          if (libraryRoom && assets.length > 0) {
            void handleAddPhotosToRoom(
              libraryRoom,
              assets.map((a) => a.id),
            );
          }
        }}
      />

      {/* Edit Room Details Modal */}
      <PortalModal
        open={Boolean(contentRoom)}
        onClose={() => setContentRoom(null)}
        title={contentRoom ? `Edit Room Details — ${contentRoom.name}` : 'Edit Room'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveContent} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">Room Category Name *</span>
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Badge Label (SUITE / ROOM)</span>
              <input
                required
                value={cBadge}
                onChange={(e) => setCBadge(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Size (m²)</span>
              <input
                type="number"
                required
                value={cSize}
                onChange={(e) => setCSize(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Bed Configuration</span>
              <input
                required
                value={cBed}
                onChange={(e) => setCBed(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">View Label</span>
            <input
              required
              value={cView}
              onChange={(e) => setCView(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Short Description *</span>
            <textarea
              required
              rows={2}
              value={cShort}
              onChange={(e) => setCShort(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Full Description *</span>
            <textarea
              required
              rows={4}
              value={cFull}
              onChange={(e) => setCFull(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">Amenities (one per line)</span>
              <textarea
                rows={4}
                value={cAmenitiesText}
                onChange={(e) => setCAmenitiesText(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Included Perks (one per line)</span>
              <textarea
                rows={4}
                value={cPerksText}
                onChange={(e) => setCPerksText(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={cPublished}
              onChange={(e) => setCPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Published on live website
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Room Details Live
          </button>
        </form>
      </PortalModal>

      {/* Edit Rates & Occupancy Modal (Owner) */}
      <PortalModal
        open={Boolean(ratesRoom)}
        onClose={() => setRatesRoom(null)}
        title={ratesRoom ? `Rates & Occupancy — ${ratesRoom.name}` : 'Edit Rates'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveRates} className="space-y-4 text-xs">
          <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
            <p className="mb-2 font-semibold text-[var(--accent-primary)] uppercase">
              International Tier (USD)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="space-y-1">
                <span>Base USD / Night</span>
                <input
                  type="number"
                  value={rIntlRate}
                  onChange={(e) => setRIntlRate(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Base Guests</span>
                <input
                  type="number"
                  min={1}
                  value={rIntlBase}
                  onChange={(e) => setRIntlBase(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Max Guests</span>
                <input
                  type="number"
                  min={1}
                  value={rIntlMax}
                  onChange={(e) => setRIntlMax(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Extra Guest USD</span>
                <input
                  type="number"
                  value={rIntlExtra}
                  onChange={(e) => setRIntlExtra(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
            </div>
            {mealPlans.length > 0 && (
              <label className="mt-2 block space-y-1">
                <span>Default Meal Plan (Intl)</span>
                <select
                  value={rIntlMp}
                  onChange={(e) => setRIntlMp(e.target.value)}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                >
                  <option value="">None</option>
                  {mealPlans.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.code} — {mp.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
            <p className="mb-2 font-semibold text-[var(--accent-primary)] uppercase">
              Sri Lankan Resident Tier (LKR)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="space-y-1">
                <span>Base LKR / Night</span>
                <input
                  type="number"
                  value={rLocalRate}
                  onChange={(e) => setRLocalRate(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Base Guests</span>
                <input
                  type="number"
                  min={1}
                  value={rLocalBase}
                  onChange={(e) => setRLocalBase(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Max Guests</span>
                <input
                  type="number"
                  min={1}
                  value={rLocalMax}
                  onChange={(e) => setRLocalMax(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
              <label className="space-y-1">
                <span>Extra Guest LKR</span>
                <input
                  type="number"
                  value={rLocalExtra}
                  onChange={(e) => setRLocalExtra(Number(e.target.value))}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                />
              </label>
            </div>
            {mealPlans.length > 0 && (
              <label className="mt-2 block space-y-1">
                <span>Default Meal Plan (Resident)</span>
                <select
                  value={rLocalMp}
                  onChange={(e) => setRLocalMp(e.target.value)}
                  className="w-full rounded-[8px] bg-[var(--surface-tint)] px-2.5 py-2"
                >
                  <option value="">None</option>
                  {mealPlans.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.code} — {mp.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <label className="block space-y-1">
            <span className="font-semibold">Booking.com Room URL (Optional)</span>
            <input
              type="url"
              value={rBookingUrl}
              onChange={(e) => setRBookingUrl(e.target.value)}
              placeholder="https://www.booking.com/hotel/lk/the-grand-hanthana.html"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={rOtaToggle}
              onChange={(e) => setROtaToggle(e.target.checked)}
              className="h-4 w-4"
            />
            Allow guests to toggle Booking.com link for this room
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Rates Live
          </button>
        </form>
      </PortalModal>

      {/* Create New Room Category Modal */}
      <PortalModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Room Category"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">Room Name *</span>
              <input
                required
                value={nName}
                onChange={(e) => {
                  setNName(e.target.value);
                  setNSlug(slugify(e.target.value));
                }}
                placeholder="e.g. Panorama Tea Suite"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL Slug *</span>
              <input
                required
                value={nSlug}
                onChange={(e) => setNSlug(slugify(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Badge</span>
              <input
                value={nBadge}
                onChange={(e) => setNBadge(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Size (m²)</span>
              <input
                type="number"
                value={nSize}
                onChange={(e) => setNSize(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Bed Config</span>
              <input
                value={nBed}
                onChange={(e) => setNBed(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">View</span>
              <input
                value={nView}
                onChange={(e) => setNView(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Intl Base Rate (USD)</span>
              <input
                type="number"
                value={nIntlRate}
                onChange={(e) => setNIntlRate(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">SL Resident Base Rate (LKR)</span>
              <input
                type="number"
                value={nLocalRate}
                onChange={(e) => setNLocalRate(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Short Description *</span>
            <textarea
              required
              rows={2}
              value={nShort}
              onChange={(e) => setNShort(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Create Room Category
          </button>
        </form>
      </PortalModal>

      {/* Edit Physical Unit Modal */}
      <PortalModal
        open={Boolean(editUnit)}
        onClose={() => setEditUnit(null)}
        title={editUnit ? `Edit Unit — ${editUnit.unitCode}` : 'Edit Unit'}
      >
        <form onSubmit={handleSaveUnit} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Display Name *</span>
            <input
              required
              value={uDisplayName}
              onChange={(e) => setUDisplayName(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Floor / Wing Label</span>
            <input
              value={uFloor}
              onChange={(e) => setUFloor(e.target.value)}
              placeholder="e.g. First Floor"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Internal Notes</span>
            <textarea
              rows={2}
              value={uNotes}
              onChange={(e) => setUNotes(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={uActive}
              onChange={(e) => setUActive(e.target.checked)}
              className="h-4 w-4"
            />
            Unit Active (available in inventory)
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={uPaused}
              onChange={(e) => setUPaused(e.target.checked)}
              className="h-4 w-4"
            />
            Pause Direct Bookings on this unit
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Unit Settings
          </button>
        </form>
      </PortalModal>
    </div>
  );
}
