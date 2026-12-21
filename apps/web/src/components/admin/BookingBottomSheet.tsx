'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  X,
  XCircle,
} from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';

export interface AdminBookingItem {
  id: string;
  bookingRef: string;
  status: string;
  source: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  infants: number;
  displayCurrency: 'LKR' | 'USD';
  totalAmount: number;
  manualPriceOverrideAmount?: number | null;
  manualPriceOverrideReason?: string | null;
  holdExpiresAt?: string | null;
  hasSyncConflict?: boolean;
  specialRequests?: string | null;
  arrivalTimeNote?: string | null;
  adminInternalNotes?: string | null;
  whatsappConfirmUrl?: string | null;
  whatsappDeclineUrl?: string | null;
  guest: {
    id: string;
    fullName: string;
    email: string;
    whatsappNumber: string;
    countryCode: string;
  };
  allocations: Array<{
    id: string;
    roomCategory?: { id: string; name: string };
    roomUnit?: { id: string; unitCode: string; displayName: string };
  }>;
}

interface ActionResult {
  action: 'APPROVED' | 'DECLINED' | 'CANCELLED';
  emailSent: boolean;
  whatsappUrl: string | null;
}

export function BookingBottomSheet({
  booking,
  open,
  onClose,
  onUpdated,
}: {
  booking: AdminBookingItem | null;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [reason, setReason] = useState('');

  if (!open || !booking) return null;

  const displayTotal = booking.manualPriceOverrideAmount ?? booking.totalAmount;
  const priceLabel =
    booking.displayCurrency === 'LKR'
      ? `LKR ${Math.round(Number(displayTotal)).toLocaleString('en-US')}`
      : `$${Number(displayTotal).toLocaleString('en-US')}`;

  const runAction = async (type: 'approve' | 'decline' | 'cancel') => {
    setBusy(true);
    setError(null);
    try {
      const body =
        type === 'approve' ? undefined : JSON.stringify({ reason: reason || undefined });
      const res = await adminFetch<{
        booking: AdminBookingItem;
        emailResult?: { sent: boolean };
        whatsappConfirmUrl?: string | null;
        whatsappDeclineUrl?: string | null;
      }>(`/admin/bookings/${booking.id}/${type}`, {
        method: 'POST',
        body,
      });

      setResult({
        action:
          type === 'approve'
            ? 'APPROVED'
            : type === 'decline'
              ? 'DECLINED'
              : 'CANCELLED',
        emailSent: Boolean(res.emailResult?.sent),
        whatsappUrl:
          type === 'approve'
            ? (res.whatsappConfirmUrl ?? null)
            : (res.whatsappDeclineUrl ?? null),
      });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Booking ${booking.bookingRef}`}
    >
      <div
        className="fixed inset-0 bg-[#1B2B22]/65 backdrop-blur-xs"
        onClick={() => {
          setResult(null);
          onClose();
        }}
      />
      <div className="relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-t-[24px] bg-[var(--surface-canvas)] p-6 shadow-2xl sm:max-w-lg sm:rounded-[22px]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="text-eyebrow text-[var(--accent-primary)]">
              {booking.status} · {booking.source.replace(/_/g, ' ')}
            </p>
            <h3 className="font-display mt-1 text-2xl">{booking.bookingRef}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              onClose();
            }}
            aria-label="Close booking details"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {booking.hasSyncConflict && (
          <div className="mt-4 flex items-center gap-2 rounded-[12px] bg-[var(--status-unavailable)]/15 p-3 text-xs font-semibold text-[var(--status-unavailable)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            iCal Sync Conflict flagged — review unit assignment immediately.
          </div>
        )}

        <div className="mt-4 space-y-2 text-sm">
          <p className="font-semibold text-[var(--surface-inverse)]">
            {booking.guest.fullName} ({booking.guest.countryCode})
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {booking.guest.email} · {booking.guest.whatsappNumber}
          </p>
          <div className="rounded-[12px] bg-[var(--surface-raised)] p-3.5 text-xs">
            <p className="font-semibold">
              {booking.checkInDate} → {booking.checkOutDate} ({booking.nights} nights)
            </p>
            <p className="mt-1 text-[var(--ink-muted)]">
              {booking.adults} adults
              {booking.children > 0 ? `, ${booking.children} children` : ''}
              {booking.infants > 0 ? `, ${booking.infants} infants` : ''} · Est.{' '}
              <strong className="text-[var(--surface-inverse)]">{priceLabel}</strong>
            </p>
            <p className="mt-1 text-[var(--ink-muted)]">
              Rooms:{' '}
              {booking.allocations
                .map((a) => `${a.roomCategory?.name ?? 'Room'} (${a.roomUnit?.unitCode ?? '-'})`)
                .join(', ')}
            </p>
            {booking.specialRequests && (
              <p className="mt-2 border-t border-[var(--border-subtle)] pt-2">
                Note: {booking.specialRequests}
              </p>
            )}
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-[10px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
            {error}
          </p>
        )}

        {/* Post-Approval / Post-Decline WhatsApp Action State */}
        {result ? (
          <div className="mt-5 space-y-3 rounded-[16px] border border-[var(--status-available)]/30 bg-[var(--status-available)]/10 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--status-available)]">
              <CheckCircle2 className="h-4 w-4" />
              Booking {result.action.toLowerCase()}
              {result.emailSent ? ' · Email sent automatically' : ' · Saved (SMTP not configured)'}
            </p>
            {result.whatsappUrl && (
              <a
                href={result.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#1E7E45] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" />
                {result.action === 'APPROVED'
                  ? 'Send WhatsApp Confirmation'
                  : 'Send WhatsApp Update'}
              </a>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {(booking.status === 'PENDING' || booking.status === 'EXPIRED') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('approve')}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[var(--status-available)] px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busy ? 'Processing...' : 'Approve Booking'}
              </button>
            )}

            {(booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional reason for decline / cancellation"
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  {booking.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction('decline')}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[var(--status-unavailable)] px-4 py-2.5 text-xs font-semibold text-[var(--status-unavailable)]"
                    >
                      <XCircle className="h-4 w-4" /> Decline
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction('cancel')}
                    className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-muted)]"
                  >
                    Cancel Stay
                  </button>
                </div>
              </div>
            )}

            {booking.whatsappConfirmUrl && booking.status === 'CONFIRMED' && (
              <a
                href={booking.whatsappConfirmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#1E7E45] px-5 py-3 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                Send WhatsApp Confirmation
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
