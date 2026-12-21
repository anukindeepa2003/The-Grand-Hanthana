'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { MediaUploader } from '@/components/admin/MediaUploader';

interface AdminUnit {
  id: string;
  unitCode: string;
  displayName: string;
  isActive: boolean;
  directBookingPaused: boolean;
  icalExportFeeds?: Array<{ id: string; channelLabel: string; exportToken: string }>;
}

interface AdminRoom {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  intlBaseRateUsd: number;
  localBaseRateLkr: number;
  bookingComUrl: string | null;
  otaToggleEnabled: boolean;
  units: AdminUnit[];
}

export default function AdminRoomsPage() {
  const { user } = useAdminUser();
  const isOwner = user?.role === 'SUPER_ADMIN';
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newUnitCode, setNewUnitCode] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminRoom[] }>('/admin/rooms');
    setRooms(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const copyIcal = (unitId: string, token: string) => {
    const url = `${window.location.origin}/api/ical/export/${unitId}/${token}.ics`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(unitId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const addUnit = async (categoryId: string) => {
    const code = (newUnitCode[categoryId] || '').trim();
    if (!code) return;
    await adminFetch(`/admin/rooms/${categoryId}/units`, {
      method: 'POST',
      body: JSON.stringify({ unitCode: code, displayName: code, isActive: true }),
    });
    setNewUnitCode((prev) => ({ ...prev, [categoryId]: '' }));
    await load();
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
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Inventory</p>
        <h1 className="font-display text-3xl">Room Categories &amp; Physical Units</h1>
      </div>

      <div className="space-y-5">
        {rooms.map((room) => (
          <div
            key={room.id}
            className="space-y-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="font-display text-2xl">{room.name}</h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  /{room.slug} · Intl ${room.intlBaseRateUsd} · SL LKR{' '}
                  {room.localBaseRateLkr.toLocaleString('en-US')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <MediaUploader
                  label="Update Photo"
                  onUploaded={async (asset) => {
                    await adminFetch(`/admin/rooms/${room.id}/content`, {
                      method: 'PATCH',
                      body: JSON.stringify({ featuredImageId: asset.id }),
                    });
                    await load();
                  }}
                />
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => void toggleOta(room)}
                    className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold ${
                      room.otaToggleEnabled
                        ? 'bg-[var(--status-available)]/15 text-[var(--status-available)]'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    Booking.com Toggle: {room.otaToggleEnabled ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
            </div>

            {/* Physical Units & 1-Tap Copy iCal Export URL */}
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Physical Room Units ({room.units.length})
              </p>
              {room.units.map((u) => {
                const defaultFeed = u.icalExportFeeds?.[0];
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--surface-canvas)] p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{u.unitCode}</span> ({u.displayName})
                      {u.directBookingPaused && (
                        <span className="ml-2 rounded bg-[var(--status-unavailable)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--status-unavailable)]">
                          Paused by Sync Fallback
                        </span>
                      )}
                    </div>
                    {defaultFeed && (
                      <button
                        type="button"
                        onClick={() => copyIcal(u.id, defaultFeed.exportToken)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3.5 py-1.5 font-semibold"
                      >
                        {copiedId === u.id ? (
                          <Check className="h-3.5 w-3.5 text-[var(--status-available)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === u.id ? 'Copied .ics URL!' : 'Copy .ics Export URL'}
                      </button>
                    )}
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
        ))}
      </div>
    </div>
  );
}
