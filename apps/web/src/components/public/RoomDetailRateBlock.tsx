'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCurrency } from '@/lib/currency-context';
import { OtaToggleCard } from './OtaToggleCard';
import { RateTierSwitcher } from './RateTierSwitcher';
import type { PublicRoomCategory, PublicSiteSettings } from '@/lib/types';

export function RoomDetailRateBlock({
  room,
  settings,
}: {
  room: PublicRoomCategory;
  settings: PublicSiteSettings;
}) {
  const { formatRoomRate } = useCurrency();
  const rate = formatRoomRate(room.intlBaseRateUsd, room.localBaseRateLkr);

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Nightly Rate
          </span>
          <RateTierSwitcher compact />
        </div>
        <p className="font-display mt-3 text-4xl text-[var(--surface-inverse)]">
          {rate.primary}
          <span className="font-body text-sm text-[var(--ink-muted)]"> / night</span>
        </p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">{rate.secondary} equivalent</p>
        <p className="mt-3 text-xs text-[var(--ink-muted)]">
          $0 today · {settings.pendingHoldHours}-hour free provisional hold · Direct confirmation
        </p>
        <Link
          href={`/book?room=${room.slug}`}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
        >
          Check Availability &amp; Book Direct
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <OtaToggleCard
        adminEnabled={settings.otaLinksAdminEnabled}
        roomEnabled={room.otaToggleEnabled}
        bookingComUrl={room.bookingComUrl}
        roomName={room.name}
      />
    </div>
  );
}
