'use client';

import React, { useState } from 'react';
import { buildBookingComUrl } from '@hanthana/shared';
import { ChevronDown, ExternalLink } from 'lucide-react';

interface OtaToggleCardProps {
  adminEnabled: boolean;
  roomEnabled: boolean;
  bookingComUrl: string | null | undefined;
  roomName: string;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  childrenCount?: number;
  rooms?: number;
}

export function OtaToggleCard({
  adminEnabled,
  roomEnabled,
  bookingComUrl,
  roomName,
  checkIn,
  checkOut,
  adults,
  childrenCount,
  rooms = 1,
}: OtaToggleCardProps) {
  const [expanded, setExpanded] = useState(false);

  if (!adminEnabled || !roomEnabled || !bookingComUrl) {
    return null;
  }

  const href = buildBookingComUrl(bookingComUrl, {
    checkIn,
    checkOut,
    adults,
    children: childrenCount,
    rooms,
  });

  return (
    <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between text-left text-sm font-medium text-[var(--ink-muted)] transition hover:text-[var(--surface-inverse)]"
      >
        <span>Prefer Booking.com?</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3 text-sm">
          <p className="text-[var(--ink-muted)]">
            Direct requests on our website carry zero booking commission and a complimentary
            provisional hold. If you prefer checking {roomName} on Booking.com, your selected dates
            and guest count will be pre-filled where supported.
          </p>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--surface-inverse)] px-4 py-2 text-xs font-semibold tracking-wider uppercase text-[var(--surface-inverse)] transition hover:bg-[var(--surface-inverse)] hover:text-[var(--surface-canvas)]"
          >
            View on Booking.com
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
