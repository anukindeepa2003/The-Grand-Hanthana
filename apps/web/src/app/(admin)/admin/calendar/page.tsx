'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { addDays, getTodayInTimezone } from '@hanthana/shared';
import { ArrowUpRight, ChevronLeft, ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import type { CalendarAvailabilityResponse } from '@/lib/types';
import { PortalModal } from '@/components/ui/PortalModal';

interface RoomBlockItem {
  id: string;
  roomUnitId: string;
  source: 'MANUAL_ADMIN' | 'ICAL_IMPORT';
  channelName: string;
  summary: string;
  startDate: string;
  endDate: string;
  promotedBooking?: { id: string; bookingRef: string } | null;
  roomUnit?: { unitCode: string; displayName: string };
}

export default function AdminCalendarPage() {
  const today = getTodayInTimezone('Asia/Colombo').date;
  const [windowStart, setWindowStart] = useState(today);
  const [availability, setAvailability] = useState<CalendarAvailabilityResponse | null>(null);
  const [blocks, setBlocks] = useState<RoomBlockItem[]>([]);
  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const [unitId, setUnitId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 2));
  const [summary, setSummary] = useState('Maintenance Block');
  const [error, setError] = useState<string | null>(null);

  // Promote iCal OTA Block → Full Booking Modal
  const [promoteBlock, setPromoteBlock] = useState<RoomBlockItem | null>(null);
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('+94 ');
  const [pEmail, setPEmail] = useState('');
  const [pCountry, setPCountry] = useState('GB');
  const [pAdults, setPAdults] = useState(2);
  const [pError, setPError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const to = addDays(windowStart, 30);
    const [avail, blk] = await Promise.all([
      adminFetch<CalendarAvailabilityResponse>(
        `/availability/calendar?from=${windowStart}&to=${to}`,
      ),
      adminFetch<{ items: RoomBlockItem[] }>(`/admin/blocks?from=${windowStart}&to=${to}`),
    ]);
    setAvailability(avail);
    setBlocks(blk.items ?? []);
    if (!unitId && avail.units?.[0]) setUnitId(avail.units[0].unitId);
  }, [windowStart, unitId]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await adminFetch('/admin/blocks', {
        method: 'POST',
        body: JSON.stringify({ roomUnitId: unitId, startDate, endDate, summary }),
      });
      setBlockModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create block');
    }
  };

  const handleDeleteBlock = async (id: string) => {
    if (!window.confirm('Remove this manual availability block?')) return;
    await adminFetch(`/admin/blocks/${id}`, { method: 'DELETE' });
    await load();
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteBlock) return;
    setPError(null);
    try {
      await adminFetch(`/admin/blocks/${promoteBlock.id}/promote`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: pName.trim(),
          whatsappNumber: pPhone.trim(),
          ...(pEmail.trim() ? { email: pEmail.trim() } : {}),
          countryCode: pCountry,
          adults: Number(pAdults) || 2,
          children: 0,
          infants: 0,
        }),
      });
      setPromoteBlock(null);
      setPName('');
      setPEmail('');
      await load();
    } catch (err) {
      setPError(err instanceof Error ? err.message : 'Unable to promote OTA block');
    }
  };

  const days14 = Array.from({ length: 14 }, (_, i) => addDays(windowStart, i));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Availability</p>
          <h1 className="font-display text-3xl">Room-Unit Calendar</h1>
        </div>
        <button
          type="button"
          onClick={() => setBlockModalOpen(true)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Plus className="h-4 w-4" /> Block Room Dates
        </button>
      </div>

      {/* Date Range Navigation Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, -14))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-1.5 font-semibold"
          >
            <ChevronLeft className="h-4 w-4" /> Prev 14 Days
          </button>
          <button
            type="button"
            onClick={() => setWindowStart(today)}
            className="min-h-[38px] rounded-full bg-[var(--surface-tint)] px-3.5 py-1.5 font-semibold"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, 14))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-1.5 font-semibold"
          >
            Next 14 Days <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <p className="font-semibold text-[var(--ink-muted)]">
          Showing {days14[0]} → {days14[days14.length - 1]}
        </p>
      </div>

      {/* Multi-Unit 14-Day Visual Timeline Grid */}
      <div className="overflow-x-auto rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
        <table className="w-full min-w-[680px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)]">
              <th className="py-2 pr-4 text-left font-semibold">Physical Unit</th>
              {days14.map((d) => (
                <th
                  key={d}
                  className={`px-1 py-2 text-center font-medium ${
                    d === today ? 'font-bold text-[var(--accent-primary)]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {d.slice(5)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {(availability?.units ?? []).map((u) => (
              <tr key={u.unitId}>
                <td className="py-3 pr-4">
                  <p className="font-semibold">{u.unitCode}</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">{u.categoryName}</p>
                </td>
                {days14.map((d) => {
                  const occupied = u.occupiedIntervals.some((iv) => iv.start <= d && d < iv.end);
                  return (
                    <td key={d} className="p-1 text-center">
                      <div
                        className={`mx-auto h-7 w-7 rounded-md ${
                          occupied
                            ? 'bg-[var(--accent-primary)]'
                            : 'bg-[var(--status-available)]/20'
                        }`}
                        title={occupied ? `${u.unitCode} occupied ${d}` : `${u.unitCode} free ${d}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Active Manual & Imported Blocks */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl">Manual &amp; Synced OTA Blocks</h2>
        <div className="space-y-2">
          {blocks.map((blk) => (
            <div
              key={blk.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <div>
                <p className="font-semibold">
                  {blk.roomUnit?.unitCode ?? blk.roomUnitId} · {blk.channelName}
                </p>
                <p className="text-[var(--ink-muted)]">
                  {blk.startDate.slice(0, 10)} → {blk.endDate.slice(0, 10)} · {blk.summary}
                </p>
              </div>
              {blk.source === 'MANUAL_ADMIN' ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteBlock(blk.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--status-unavailable)] px-3 py-1.5 text-[11px] font-semibold text-[var(--status-unavailable)]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-tint)] px-3 py-1 text-[10px] font-semibold">
                    <Lock className="h-3 w-3" /> iCal Synced
                  </span>
                  {!blk.promotedBooking && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromoteBlock(blk);
                        setPError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-semibold text-white"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" /> Promote to Booking
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {blocks.length === 0 && (
            <p className="text-xs text-[var(--ink-muted)]">No blocks in this 30-day window.</p>
          )}
        </div>
      </section>

      {/* Manual Block Modal */}
      <PortalModal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Block Room Dates (Manual / Maintenance)"
      >
        <form onSubmit={handleCreateBlock} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Physical Unit</span>
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            >
              {(availability?.units ?? []).map((u) => (
                <option key={u.unitId} value={u.unitId}>
                  {u.unitCode} — {u.categoryName}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Start Date</span>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">End Date (Check-out)</span>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Reason / Label</span>
            <input
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          {error && <p className="text-[var(--status-unavailable)]">{error}</p>}
          <button
            type="submit"
            className="min-h-[48px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Availability Block
          </button>
        </form>
      </PortalModal>

      {/* Promote OTA Block Modal */}
      <PortalModal
        open={Boolean(promoteBlock)}
        onClose={() => setPromoteBlock(null)}
        title="Promote OTA iCal Block to Full Booking"
      >
        {promoteBlock && (
          <form onSubmit={handlePromoteSubmit} className="space-y-4 text-xs">
            <p className="rounded-[10px] bg-[var(--surface-canvas)] p-3 text-[var(--ink-muted)]">
              Converting <strong>{promoteBlock.channelName}</strong> block (
              {promoteBlock.startDate.slice(0, 10)} → {promoteBlock.endDate.slice(0, 10)}) on{' '}
              <strong>{promoteBlock.roomUnit?.unitCode}</strong> into a tracked reservation.
            </p>
            <label className="block space-y-1">
              <span className="font-semibold">Guest Full Name *</span>
              <input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold">WhatsApp / Phone *</span>
                <input
                  required
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Guest Email (Optional)</span>
                <input
                  type="email"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Rate Tier Country</span>
                <select
                  value={pCountry}
                  onChange={(e) => setPCountry(e.target.value)}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                >
                  <option value="GB">International (USD)</option>
                  <option value="LK">Sri Lanka (LKR)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Adults</span>
                <input
                  type="number"
                  min={1}
                  value={pAdults}
                  onChange={(e) => setPAdults(Number(e.target.value))}
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                />
              </label>
            </div>
            {pError && <p className="text-[var(--status-unavailable)]">{pError}</p>}
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
            >
              Promote to Confirmed Booking
            </button>
          </form>
        )}
      </PortalModal>
    </div>
  );
}
