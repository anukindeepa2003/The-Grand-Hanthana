'use client';

import React from 'react';
import { buildBookingComUrl, buildWhatsAppUrl } from '@hanthana/shared';
import { ExternalLink, MessageCircle } from 'lucide-react';
import type { PublicSiteSettings } from '@/lib/types';

export function FallbackBookingCard({
  settings,
  checkIn,
  checkOut,
  adults,
  childrenCount,
  roomBookingComUrl,
}: {
  settings: PublicSiteSettings;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  childrenCount?: number;
  roomBookingComUrl?: string | null;
}) {
  const bookingUrl = roomBookingComUrl || settings.socialLinksJson?.bookingComPropertyUrl || null;
  const prefilledBookingUrl = bookingUrl
    ? buildBookingComUrl(bookingUrl, {
        checkIn,
        checkOut,
        adults,
        children: childrenCount,
        rooms: 1,
      })
    : null;

  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.propertyName}! I would like to reserve a room${
      checkIn && checkOut ? ` from ${checkIn} to ${checkOut}` : ''
    }${adults ? ` for ${adults} guests` : ''}.`,
  );

  return (
    <div className="mx-auto max-w-xl rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center shadow-sm">
      <p className="text-eyebrow text-[var(--accent-primary)]">Reservations</p>
      <h2 className="text-display-h2 mt-3">Complete your reservation</h2>
      <p className="mt-3 text-sm text-[var(--ink-muted)]">
        Direct online reservations are temporarily paused while calendar synchronization is under
        maintenance. You can reserve immediately using the options below.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        {prefilledBookingUrl && (
          <a
            href={prefilledBookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
          >
            Continue on Booking.com
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--surface-inverse)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-inverse)] transition hover:bg-[var(--surface-inverse)] hover:text-[var(--surface-canvas)]"
        >
          <MessageCircle className="h-4 w-4" />
          Book via WhatsApp
        </a>
      </div>
    </div>
  );
}
