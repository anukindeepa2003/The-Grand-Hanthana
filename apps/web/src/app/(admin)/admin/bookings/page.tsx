'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { addDays, getTodayInTimezone } from '@hanthana/shared';
import { adminFetch } from '@/lib/admin-api';
import {
  BookingBottomSheet,
  type AdminBookingItem,
} from '@/components/admin/BookingBottomSheet';
import { PortalModal } from '@/components/ui/PortalModal';

interface RoomOption {
  id: string;
  name: string;
}

export default function AdminBookingsPage() {
  const [items, setItems] = useState<AdminBookingItem[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<AdminBookingItem | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  // Manual walk-in form
  const today = getTodayInTimezone('Asia/Colombo').date;
  const [mRoomId, setMRoomId] = useState('');
  const [mCheckIn, setMCheckIn] = useState(today);
  const [mCheckOut, setMCheckOut] = useState(addDays(today, 1));
  const [mName, setMName] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mPhone, setMPhone] = useState('+94 ');
  const [mCountry, setMCountry] = useState('LK');
  const [mAdults, setMAdults] = useState(2);
  const [mOverridePrice, setMOverridePrice] = useState('');
  const [mOverrideReason, setMOverrideReason] = useState('');
  const [mError, setMError] = useState<string | null>(null);
  const [mSaving, setMSaving] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (q.trim()) params.set('q', q.trim());
    const [bkRes, rmRes] = await Promise.all([
      adminFetch<{ items: AdminBookingItem[] }>(`/admin/bookings?${params.toString()}`),
      adminFetch<{ items: RoomOption[] }>('/admin/rooms'),
    ]);
    setItems(bkRes.items ?? []);
    setRooms(rmRes.items ?? []);
    if (!mRoomId && rmRes.items?.[0]) setMRoomId(rmRes.items[0].id);
  }, [statusFilter, q, mRoomId]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMSaving(true);
    setMError(null);
    try {
      await adminFetch('/admin/bookings/manual', {
        method: 'POST',
        body: JSON.stringify({
          checkInDate: mCheckIn,
          checkOutDate: mCheckOut,
          adults: mAdults,
          children: 0,
          infants: 0,
          countryCode: mCountry,
          rooms: [{ roomCategoryId: mRoomId, quantity: 1 }],
          fullName: mName,
          email: mEmail,
          whatsappNumber: mPhone,
          status: 'CONFIRMED',
          ...(mOverridePrice
            ? {
                manualPriceOverrideAmount: Number(mOverridePrice),
                manualPriceOverrideReason: mOverrideReason || 'Walk-in negotiated rate',
              }
            : {}),
        }),
      });
      setManualOpen(false);
      setMName('');
      setMEmail('');
      setMOverridePrice('');
      setMOverrideReason('');
      await load();
    } catch (err) {
      setMError(err instanceof Error ? err.message : 'Failed to create walk-in booking');
    } finally {
      setMSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Reservations</p>
          <h1 className="font-display text-3xl">Bookings</h1>
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Walk-in / Phone Booking
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ref, guest, email, phone..."
            className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] py-2.5 pr-4 pl-10 text-xs outline-none"
          />
        </div>
        {['', 'PENDING', 'CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'EXPIRED'].map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3.5 py-2 text-xs font-semibold ${
              statusFilter === st
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
            }`}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {/* Responsive Card List */}
      <div className="space-y-3">
        {items.map((bk) => {
          const total = bk.manualPriceOverrideAmount ?? bk.totalAmount;
          const totalText =
            bk.displayCurrency === 'LKR'
              ? `LKR ${Math.round(Number(total)).toLocaleString('en-US')}`
              : `$${Number(total).toLocaleString('en-US')}`;
          return (
            <button
              key={bk.id}
              type="button"
              onClick={() => setSelected(bk)}
              className="flex w-full flex-col justify-between gap-2 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-left transition hover:border-[var(--accent-primary)] sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[var(--accent-primary)]">
                    {bk.bookingRef}
                  </span>
                  <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                    {bk.status}
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)] uppercase">
                    {bk.source.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="mt-1 font-semibold">{bk.guest.fullName}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {bk.checkInDate} → {bk.checkOutDate} ({bk.nights}n) ·{' '}
                  {bk.allocations.map((a) => a.roomCategory?.name).join(', ')}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="font-display text-xl">{totalText}</p>
                <p className="text-[11px] text-[var(--ink-muted)]">Tap to manage →</p>
              </div>
            </button>
          );
        })}
        {items.length === 0 && (
          <p className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center text-sm text-[var(--ink-muted)]">
            No bookings match this filter.
          </p>
        )}
      </div>

      <BookingBottomSheet
        booking={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onUpdated={() => void load()}
      />

      <PortalModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Add Walk-in / Phone Booking"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Room Category</span>
              <select
                value={mRoomId}
                onChange={(e) => setMRoomId(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Rate Tier Country</span>
              <select
                value={mCountry}
                onChange={(e) => setMCountry(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="LK">Sri Lanka (LKR)</option>
                <option value="GB">International (USD)</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Check-in</span>
              <input
                type="date"
                required
                value={mCheckIn}
                onChange={(e) => setMCheckIn(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Check-out</span>
              <input
                type="date"
                required
                value={mCheckOut}
                onChange={(e) => setMCheckOut(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Guest Full Name *</span>
              <input
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Email *</span>
              <input
                required
                type="email"
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Phone / WhatsApp *</span>
              <input
                required
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Adults</span>
              <input
                type="number"
                min={1}
                value={mAdults}
                onChange={(e) => setMAdults(Number(e.target.value) || 1)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Negotiated Price Override (Optional)</span>
              <input
                type="number"
                value={mOverridePrice}
                onChange={(e) => setMOverridePrice(e.target.value)}
                placeholder="Leave blank for standard rate"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Override Reason (If overriding)</span>
              <input
                value={mOverrideReason}
                onChange={(e) => setMOverrideReason(e.target.value)}
                placeholder="Repeat guest / group discount"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          {mError && <p className="text-xs text-[var(--status-unavailable)]">{mError}</p>}
          <button
            type="submit"
            disabled={mSaving}
            className="min-h-[48px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {mSaving ? 'Creating...' : 'Create Confirmed Booking'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}
