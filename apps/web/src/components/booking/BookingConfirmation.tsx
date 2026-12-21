'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, ExternalLink, MessageCircle } from 'lucide-react';

export interface BookingConfirmationData {
  bookingRef: string;
  guestStatusToken: string;
  statusUrl?: string;
  holdExpiresAt: string;
  guestWhatsappLink: string | null;
  totalFormatted: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
}

export function BookingConfirmation({ data }: { data: BookingConfirmationData }) {
  const localStatusHref = `/booking/${encodeURIComponent(data.bookingRef)}?token=${encodeURIComponent(data.guestStatusToken)}`;

  return (
    <div className="mx-auto max-w-2xl rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 shadow-sm sm:p-10">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-9 w-9 text-[var(--status-available)]" />
        <div>
          <p className="text-eyebrow text-[var(--status-available)]">Provisional Hold Created</p>
          <h2 className="font-display text-3xl">Reference {data.bookingRef}</h2>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)]">
        Your room(s) are held immediately at <strong>$0 today</strong>. We have emailed your
        booking summary and alerted our reservations desk in Hanthana. Once approved, you will
        receive your final confirmation via Email and WhatsApp.
      </p>

      <div className="mt-6 space-y-2 rounded-[16px] bg-[var(--surface-tint)]/70 p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-[var(--surface-inverse)]">
          <Clock className="h-4 w-4 text-[var(--accent-primary)]" />
          Hold valid until {new Date(data.holdExpiresAt).toLocaleString()}
        </p>
        <p className="text-xs text-[var(--ink-muted)]">
          Stay: {data.checkInDate} → {data.checkOutDate} ({data.nights} nights) · Estimated Total:{' '}
          <strong className="text-[var(--surface-inverse)]">{data.totalFormatted}</strong>
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {data.guestWhatsappLink && (
          <a
            href={data.guestWhatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
          >
            <MessageCircle className="h-4 w-4" />
            Message Hotel on WhatsApp
          </a>
        )}
        <Link
          href={localStatusHref}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--surface-inverse)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-inverse)] transition hover:bg-[var(--surface-inverse)] hover:text-[var(--surface-canvas)]"
        >
          View Live Booking Status
          <ExternalLink className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
