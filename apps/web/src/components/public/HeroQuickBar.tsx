'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDays, getTodayInTimezone } from '@hanthana/shared';
import { ArrowRight, Calendar, Users } from 'lucide-react';

export function HeroQuickBar({ timezone = 'Asia/Colombo' }: { timezone?: string }) {
  const router = useRouter();
  const today = getTodayInTimezone(timezone).date;
  const [checkIn, setCheckIn] = useState(() => addDays(today, 1));
  const [checkOut, setCheckOut] = useState(() => addDays(today, 3));
  const [adults, setAdults] = useState(2);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    params.set('adults', String(adults));
    router.push(`/book?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 grid gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3 shadow-sm sm:grid-cols-12"
    >
      <label className="flex flex-col gap-1 rounded-[10px] bg-[var(--surface-tint)]/60 px-3 py-2 sm:col-span-4">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          <Calendar className="h-3.5 w-3.5" /> Check-in
        </span>
        <input
          type="date"
          min={today}
          value={checkIn}
          onChange={(e) => {
            const next = e.target.value;
            setCheckIn(next);
            if (next && checkOut <= next) {
              setCheckOut(addDays(next, 1));
            }
          }}
          className="bg-transparent text-sm font-medium text-[var(--surface-inverse)] outline-none"
        />
      </label>

      <label className="flex flex-col gap-1 rounded-[10px] bg-[var(--surface-tint)]/60 px-3 py-2 sm:col-span-4">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          <Calendar className="h-3.5 w-3.5" /> Check-out
        </span>
        <input
          type="date"
          min={checkIn ? addDays(checkIn, 1) : addDays(today, 1)}
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
          className="bg-transparent text-sm font-medium text-[var(--surface-inverse)] outline-none"
        />
      </label>

      <label className="flex flex-col gap-1 rounded-[10px] bg-[var(--surface-tint)]/60 px-3 py-2 sm:col-span-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          <Users className="h-3.5 w-3.5" /> Guests
        </span>
        <select
          value={adults}
          onChange={(e) => setAdults(Number(e.target.value))}
          className="bg-transparent text-sm font-medium text-[var(--surface-inverse)] outline-none"
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'Guest' : 'Guests'}
            </option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        className="flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] sm:col-span-2"
      >
        <span>Check</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
