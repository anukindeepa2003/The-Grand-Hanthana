import React from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, MessageCircle, XCircle } from 'lucide-react';
import { getGuestBookingStatus } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function GuestBookingStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { ref } = await params;
  const { token } = await searchParams;

  const booking = token ? await getGuestBookingStatus(ref, token) : null;

  if (!booking) {
    return (
      <div className="pt-36 pb-24">
        <div className="container-narrow max-w-xl rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-[var(--status-unavailable)]" />
          <h1 className="font-display mt-4 text-3xl">Reservation link invalid or expired</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Please open the full status link sent in your booking email, or contact our team
            directly.
          </p>
          <div className="mt-6">
            <Link
              href="/contact"
              className="rounded-full bg-[var(--surface-inverse)] px-6 py-3 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isConfirmed = booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN';
  const isPending = booking.status === 'PENDING';
  const currencyPrefix = booking.displayCurrency === 'LKR' ? 'LKR ' : '$';

  return (
    <div className="pt-32 pb-24">
      <div className="container-narrow max-w-2xl space-y-6">
        <div className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
            <div>
              <p className="text-eyebrow text-[var(--accent-primary)]">Reservation Reference</p>
              <h1 className="font-display mt-1 text-3xl">{booking.bookingRef}</h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wider uppercase ${
                isConfirmed
                  ? 'bg-[var(--status-available)]/15 text-[var(--status-available)]'
                  : isPending
                    ? 'bg-[var(--status-partial)]/15 text-[var(--status-partial)]'
                    : 'bg-[var(--status-unavailable)]/15 text-[var(--status-unavailable)]'
              }`}
            >
              {isConfirmed ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {booking.status}
            </span>
          </div>

          <div className="mt-6 space-y-4 text-sm">
            <p className="text-[var(--ink-muted)]">
              Guest: <strong className="text-[var(--surface-inverse)]">{booking.guestName}</strong>
            </p>
            <p className="flex items-center gap-2 text-[var(--ink-muted)]">
              <Calendar className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                {booking.checkInDate} → {booking.checkOutDate} ({booking.nights} nights ·{' '}
                {booking.adults} adults
                {booking.children > 0 ? `, ${booking.children} children` : ''}
                {booking.infants > 0 ? `, ${booking.infants} infants` : ''})
              </span>
            </p>
            {isPending && booking.holdExpiresAt && (
              <p className="rounded-[12px] bg-[var(--status-partial)]/10 px-4 py-3 text-xs text-[var(--surface-inverse)]">
                Provisional hold valid until{' '}
                <strong>{new Date(booking.holdExpiresAt).toLocaleString()}</strong> while our team
                reviews your request.
              </p>
            )}
          </div>

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-sm">
            {booking.rooms.map((r, i) => (
              <div key={i} className="flex justify-between py-3">
                <span>
                  {r.categoryName}{' '}
                  <span className="text-xs text-[var(--ink-muted)]">({r.unitName})</span>
                </span>
                <span className="font-semibold">
                  {currencyPrefix}
                  {Number(r.lineTotal).toLocaleString('en-US')}
                </span>
              </div>
            ))}
            {booking.extras.map((ex, i) => (
              <div key={i} className="flex justify-between py-3 text-[var(--ink-muted)]">
                <span>
                  {ex.name} × {ex.quantity} {ex.isReturnTrip ? '(Return)' : ''}
                </span>
                <span>
                  {currencyPrefix}
                  {Number(ex.lineTotal).toLocaleString('en-US')}
                </span>
              </div>
            ))}
            <div className="flex justify-between py-4 text-base font-semibold">
              <span>Estimated Total</span>
              <span>
                {currencyPrefix}
                {Number(booking.totalAmount).toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {booking.guestWhatsappLink && (
            <div className="mt-6">
              <a
                href={booking.guestWhatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)]"
              >
                <MessageCircle className="h-4 w-4" />
                Message Hotel on WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
