'use client';

import React, { useState } from 'react';
import { Tag } from 'lucide-react';
import type { BookingQuote } from '@/lib/types';

interface StickyQuoteSummaryProps {
  checkIn: string;
  checkOut: string;
  adults: number;
  childrenCount: number;
  infants: number;
  countryCode: string;
  checkInTime: string;
  checkOutTime: string;
  holdHours: number;
  quote: BookingQuote | null;
  quoteLoading: boolean;
  promoInput: string;
  promoError: string | null;
  onPromoInputChange: (val: string) => void;
  onApplyPromo: () => void;
  onEditDates: () => void;
}

export function StickyQuoteSummary({
  checkIn,
  checkOut,
  adults,
  childrenCount,
  infants,
  countryCode,
  checkInTime,
  checkOutTime,
  holdHours,
  quote,
  quoteLoading,
  promoInput,
  promoError,
  onPromoInputChange,
  onApplyPromo,
  onEditDates,
}: StickyQuoteSummaryProps) {
  const [showPromo, setShowPromo] = useState(false);

  const fmt = (amount: number, currency: 'LKR' | 'USD') =>
    currency === 'LKR'
      ? `LKR ${Math.round(amount).toLocaleString('en-US')}`
      : `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  return (
    <aside className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-6 shadow-sm lg:sticky lg:top-28">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Your Request</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {countryCode === 'LK' ? 'Sri Lankan Resident Rate (LKR)' : 'International Rate (USD)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onEditDates}
          className="text-xs font-semibold text-[var(--accent-primary)] underline"
        >
          Edit
        </button>
      </div>

      <div className="mt-4 space-y-2 text-xs text-[var(--ink-muted)]">
        <div className="flex justify-between">
          <span>Dates</span>
          <span className="font-semibold text-[var(--surface-inverse)]">
            {checkIn && checkOut ? `${checkIn} → ${checkOut}` : 'Select dates'}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Check-in / out</span>
          <span>
            {checkInTime} / {checkOutTime}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Guests</span>
          <span className="font-semibold text-[var(--surface-inverse)]">
            {adults} adult{adults !== 1 ? 's' : ''}
            {childrenCount > 0 ? `, ${childrenCount} child${childrenCount !== 1 ? 'ren' : ''}` : ''}
            {infants > 0 ? `, ${infants} infant${infants !== 1 ? 's' : ''}` : ''}
          </span>
        </div>
      </div>

      {quoteLoading && (
        <p className="mt-5 text-xs text-[var(--ink-muted)]">Calculating live rates...</p>
      )}

      {quote && !quoteLoading && (
        <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--ink-muted)]">
              Rooms ({quote.nights} night{quote.nights !== 1 ? 's' : ''})
            </span>
            <span>{fmt(quote.subtotalRooms, quote.displayCurrency)}</span>
          </div>
          {quote.subtotalExtraGuests > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--ink-muted)]">Extra guests / child bed</span>
              <span>{fmt(quote.subtotalExtraGuests, quote.displayCurrency)}</span>
            </div>
          )}
          {quote.subtotalMeals > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--ink-muted)]">
                Meals ({quote.mealPlan?.code ?? 'Plan'})
              </span>
              <span>{fmt(quote.subtotalMeals, quote.displayCurrency)}</span>
            </div>
          )}
          {quote.discountAmount > 0 && (
            <div className="flex justify-between text-[var(--status-available)]">
              <span>Promo ({quote.promo?.code})</span>
              <span>-{fmt(quote.discountAmount, quote.displayCurrency)}</span>
            </div>
          )}
          {quote.serviceChargeAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--ink-muted)]">
                Service charge ({quote.serviceChargePct}%)
              </span>
              <span>{fmt(quote.serviceChargeAmount, quote.displayCurrency)}</span>
            </div>
          )}
          {quote.subtotalExtras > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--ink-muted)]">Optional extras</span>
              <span>{fmt(quote.subtotalExtras, quote.displayCurrency)}</span>
            </div>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">Estimated Total</span>
              <span className="font-display text-2xl text-[var(--surface-inverse)]">
                {fmt(quote.totalAmount, quote.displayCurrency)}
              </span>
            </div>
            <p className="text-right text-xs text-[var(--ink-muted)]">
              Approx. {fmt(quote.secondaryCurrencyTotal, quote.secondaryCurrency)} (1 USD ={' '}
              {quote.exchangeRateUsed} LKR)
            </p>
          </div>
        </div>
      )}

      {/* Promo Code */}
      <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
        <button
          type="button"
          onClick={() => setShowPromo((p) => !p)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--surface-inverse)]"
        >
          <Tag className="h-3.5 w-3.5" /> Have a promo code?
        </button>
        {showPromo && (
          <div className="mt-2.5 flex gap-2">
            <input
              value={promoInput}
              onChange={(e) => onPromoInputChange(e.target.value.toUpperCase())}
              placeholder="ENTER CODE"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2 text-xs uppercase outline-none"
            />
            <button
              type="button"
              onClick={onApplyPromo}
              className="rounded-[10px] bg-[var(--surface-inverse)] px-3.5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
            >
              Apply
            </button>
          </div>
        )}
        {promoError && (
          <p className="mt-1.5 text-xs text-[var(--status-unavailable)]">{promoError}</p>
        )}
      </div>

      <p className="mt-4 rounded-[12px] bg-[var(--surface-tint)]/70 p-3 text-xs leading-relaxed text-[var(--ink-muted)]">
        <strong className="text-[var(--surface-inverse)]">$0 charged today.</strong> Submitting
        places a complimentary {holdHours}-hour provisional hold while our team confirms via email
        and WhatsApp.
      </p>
    </aside>
  );
}
