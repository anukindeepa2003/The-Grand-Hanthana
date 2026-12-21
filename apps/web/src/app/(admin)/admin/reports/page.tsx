'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { addDays, getTodayInTimezone } from '@hanthana/shared';
import { Download } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { getClientApiBase } from '@/lib/api';

interface ReportSummary {
  occupancy: {
    occupancyPct: number;
    occupiedNights: number;
    availableCapacityNights: number;
    provisionalPipelineNights: number;
    maintenanceBlockNights: number;
    otaBlockNights: number;
  };
  revenue: {
    lkrTotal: number;
    usdTotal: number;
    normalizedTotalUsd: number;
    normalizedTotalLkr: number;
  };
  bySource: Record<string, number>;
  byStatus: Record<string, number>;
}

export default function AdminReportsPage() {
  const today = getTodayInTimezone('Asia/Colombo').date;
  const [from, setFrom] = useState(addDays(today, -30));
  const [to, setTo] = useState(addDays(today, 1));
  const [summary, setSummary] = useState<ReportSummary | null>(null);

  const load = useCallback(async () => {
    const data = await adminFetch<ReportSummary>(
      `/admin/reports/summary?from=${from}&to=${to}`,
    );
    setSummary(data);
  }, [from, to]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const csvUrl = `${getClientApiBase()}/admin/reports/export.csv?from=${from}&to=${to}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Analytics</p>
          <h1 className="font-display text-3xl">Occupancy &amp; Dual-Currency Reports</h1>
        </div>
        <a
          href={csvUrl}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <Download className="h-4 w-4" /> Export CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="text-xs">
          <span className="mr-2 font-semibold">From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3 py-2"
          />
        </label>
        <label className="text-xs">
          <span className="mr-2 font-semibold">To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-3 py-2"
          />
        </label>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
              Occupancy %
            </p>
            <p className="font-display mt-2 text-3xl text-[var(--status-available)]">
              {summary.occupancy.occupancyPct}%
            </p>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
              {summary.occupancy.occupiedNights} / {summary.occupancy.availableCapacityNights}{' '}
              nights (excl. {summary.occupancy.maintenanceBlockNights} maint.)
            </p>
          </div>
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
              Provisional Pipeline
            </p>
            <p className="font-display mt-2 text-3xl text-[var(--status-partial)]">
              {summary.occupancy.provisionalPipelineNights}n
            </p>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
              Pending holds (excluded from Occupancy %)
            </p>
          </div>
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
              Direct Currencies
            </p>
            <p className="mt-2 text-sm font-bold">
              USD: ${summary.revenue.usdTotal.toLocaleString('en-US')}
            </p>
            <p className="text-sm font-bold">
              LKR: {Math.round(summary.revenue.lkrTotal).toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
              Normalized Total
            </p>
            <p className="font-display mt-2 text-2xl">
              ${summary.revenue.normalizedTotalUsd.toLocaleString('en-US')}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              LKR {Math.round(summary.revenue.normalizedTotalLkr).toLocaleString('en-US')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
