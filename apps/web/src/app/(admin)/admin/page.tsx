'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CalendarCheck, Clock, RefreshCw } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import {
  BookingBottomSheet,
  type AdminBookingItem,
} from '@/components/admin/BookingBottomSheet';

interface OverviewData {
  todayArrivalsCount: number;
  todayDeparturesCount: number;
  pendingHoldsCount: number;
  syncConflictsCount: number;
  occupancyPct30d: number;
  provisionalPipelineNights30d: number;
  revenue30d: {
    lkrTotal: number;
    usdTotal: number;
    normalizedTotalUsd: number;
    normalizedTotalLkr: number;
  };
}

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [pending, setPending] = useState<AdminBookingItem[]>([]);
  const [selected, setSelected] = useState<AdminBookingItem | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, bk] = await Promise.all([
        adminFetch<OverviewData>('/admin/reports/overview'),
        adminFetch<{ items: AdminBookingItem[] }>('/admin/bookings?status=PENDING&limit=20'),
      ]);
      setOverview(ov);
      setPending(bk.items ?? []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Operations Overview</p>
          <h1 className="font-display text-3xl">Today at Hanthana</h1>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-4 py-2 text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {overview && overview.syncConflictsCount > 0 && (
        <Link
          href="/admin/bookings?hasSyncConflict=true"
          className="flex items-center justify-between rounded-[16px] border border-[var(--status-unavailable)]/40 bg-[var(--status-unavailable)]/12 p-4 text-sm font-semibold text-[var(--status-unavailable)]"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            {overview.syncConflictsCount} iCal Sync Conflict(s) need attention
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
            Pending Holds
          </p>
          <p className="font-display mt-2 text-3xl text-[var(--status-partial)]">
            {overview?.pendingHoldsCount ?? 0}
          </p>
        </div>
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
            Arrivals / Dep.
          </p>
          <p className="font-display mt-2 text-3xl">
            {overview?.todayArrivalsCount ?? 0} / {overview?.todayDeparturesCount ?? 0}
          </p>
        </div>
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
            30d Occupancy
          </p>
          <p className="font-display mt-2 text-3xl text-[var(--status-available)]">
            {overview?.occupancyPct30d ?? 0}%
          </p>
        </div>
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
            30d Norm. Rev
          </p>
          <p className="font-display mt-2 text-2xl">
            ${Math.round(overview?.revenue30d?.normalizedTotalUsd ?? 0).toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* Pending Approvals Queue (Phone-first Tap Cards) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Pending Approvals</h2>
          <Link href="/admin/bookings" className="text-xs font-semibold text-[var(--accent-primary)]">
            All bookings →
          </Link>
        </div>

        {pending.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 text-center text-sm text-[var(--ink-muted)]">
            <CalendarCheck className="mx-auto mb-2 h-7 w-7 text-[var(--status-available)]" />
            All clear — no pending booking inquiries waiting for review.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {pending.map((bk) => {
              const total =
                bk.displayCurrency === 'LKR'
                  ? `LKR ${Math.round(Number(bk.totalAmount)).toLocaleString('en-US')}`
                  : `$${Number(bk.totalAmount).toLocaleString('en-US')}`;
              return (
                <button
                  key={bk.id}
                  type="button"
                  onClick={() => setSelected(bk)}
                  className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-left shadow-xs transition hover:border-[var(--accent-primary)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--accent-primary)]">
                      {bk.bookingRef}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-partial)]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--status-partial)]">
                      <Clock className="h-3 w-3" /> Pending Hold
                    </span>
                  </div>
                  <p className="mt-2 font-semibold">{bk.guest.fullName}</p>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {bk.checkInDate} → {bk.checkOutDate} ({bk.nights}n) · {total}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {bk.allocations.map((a) => a.roomCategory?.name).join(', ')}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <BookingBottomSheet
        booking={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onUpdated={() => void load()}
      />
    </div>
  );
}
