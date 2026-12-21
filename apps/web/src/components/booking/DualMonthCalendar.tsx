'use client';

import React, { useMemo, useState } from 'react';
import { addDays } from '@hanthana/shared';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { CalendarAvailabilityResponse } from '@/lib/types';
import { getMaxContinuousCheckoutDate, isUnitContinuouslyFree } from './availability-math';

interface DualMonthCalendarProps {
  availability: CalendarAvailabilityResponse | null;
  loading?: boolean;
  checkIn: string;
  checkOut: string;
  initialMonth?: string; // YYYY-MM
  maxNights?: number;
  onSelectRange: (checkIn: string, checkOut: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number);
  return { year: y || 2026, month: (m || 1) - 1 };
}

function addMonths(ym: string, delta: number): string {
  const { year, month } = parseYearMonth(ym);
  const d = new Date(Date.UTC(year, month + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildMonthGrid(ym: string): Array<string | null> {
  const { year, month } = parseYearMonth(ym);
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDow; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}

export function DualMonthCalendar({
  availability,
  loading = false,
  checkIn,
  checkOut,
  initialMonth,
  maxNights = 30,
  onSelectRange,
}: DualMonthCalendarProps) {
  const defaultMonth =
    initialMonth ||
    (checkIn ? checkIn.slice(0, 7) : availability?.todayDate.slice(0, 7)) ||
    '2026-12';
  const [baseMonth, setBaseMonth] = useState(defaultMonth);
  const [showPerUnit, setShowPerUnit] = useState(false);

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarAvailabilityResponse['days'][number]>();
    for (const d of availability?.days ?? []) {
      map.set(d.date, d);
    }
    return map;
  }, [availability]);

  const selectingCheckout = Boolean(checkIn && !checkOut);
  const maxCheckoutDate = useMemo(() => {
    if (!selectingCheckout || !availability) return null;
    const horizon = addDays(checkIn, maxNights);
    return getMaxContinuousCheckoutDate(availability.units, checkIn, horizon);
  }, [selectingCheckout, availability, checkIn, maxNights]);

  const months = [baseMonth, addMonths(baseMonth, 1)];
  const minMonth = availability?.todayDate.slice(0, 7) ?? defaultMonth;

  const handleDayClick = (iso: string) => {
    if (!checkIn || (checkIn && checkOut)) {
      onSelectRange(iso, '');
      return;
    }
    if (iso <= checkIn) {
      onSelectRange(iso, '');
      return;
    }
    onSelectRange(checkIn, iso);
  };

  return (
    <div className="space-y-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Availability Calendar</p>
          <p className="text-xs text-[var(--ink-muted)]">
            {selectingCheckout
              ? 'Select your check-out date (11:00 AM check-out allows handover on booked nights)'
              : 'Select your check-in date (check-in from 2:00 PM)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(checkIn || checkOut) && (
            <button
              type="button"
              onClick={() => onSelectRange('', '')}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--surface-inverse)]"
            >
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          )}
          <button
            type="button"
            disabled={baseMonth <= minMonth}
            onClick={() => setBaseMonth((m) => addMonths(m, -1))}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setBaseMonth((m) => addMonths(m, 1))}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Dual Month Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {months.map((ym) => {
          const { year, month } = parseYearMonth(ym);
          const cells = buildMonthGrid(ym);
          return (
            <div key={ym}>
              <h3 className="font-display mb-3 text-center text-lg font-medium">
                {MONTH_NAMES[month]} {year}
              </h3>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--ink-muted)]">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="py-1">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((iso, idx) => {
                  if (!iso) return <div key={`e-${idx}`} />;
                  const dayNum = Number(iso.slice(8, 10));
                  const info = dayMap.get(iso);
                  const isStart = iso === checkIn;
                  const isEnd = iso === checkOut;
                  const inRange = Boolean(checkIn && checkOut && iso > checkIn && iso < checkOut);

                  let disabled = loading;
                  let isCheckoutOnly = false;

                  if (!loading && availability) {
                    const isPastOrCutoff =
                      info?.status === 'DISABLED' ||
                      iso < availability.todayDate ||
                      (iso === availability.todayDate && !availability.sameDayBookable);

                    if (selectingCheckout) {
                      if (iso <= checkIn) {
                        disabled = isPastOrCutoff || info?.status === 'FULLY_BOOKED';
                      } else {
                        const reachable =
                          maxCheckoutDate !== null &&
                          iso <= maxCheckoutDate &&
                          availability.units.some((u) => isUnitContinuouslyFree(u, checkIn, iso));
                        disabled = !reachable;
                        if (reachable && info?.status === 'FULLY_BOOKED') {
                          isCheckoutOnly = true;
                        }
                      }
                    } else {
                      disabled = isPastOrCutoff || info?.status === 'FULLY_BOOKED';
                    }
                  }

                  const partial = info?.status === 'PARTIAL' && !disabled && !isStart && !isEnd;

                  return (
                    <button
                      key={iso}
                      type="button"
                      data-testid={`cal-day-${iso}`}
                      disabled={disabled}
                      onClick={() => handleDayClick(iso)}
                      title={
                        isCheckoutOnly
                          ? 'Available for 11:00 AM check-out'
                          : info?.status === 'PARTIAL'
                            ? `${info.availableUnits} of ${info.totalUnits} rooms left`
                            : info?.status === 'FULLY_BOOKED'
                              ? 'Fully booked'
                              : undefined
                      }
                      className={`relative flex h-11 flex-col items-center justify-center rounded-[10px] text-xs font-medium transition ${
                        isStart || isEnd
                          ? 'bg-[var(--accent-primary)] font-semibold text-[var(--surface-canvas)]'
                          : inRange
                            ? 'bg-[var(--accent-primary)]/18 text-[var(--surface-inverse)]'
                            : isCheckoutOnly
                              ? 'border-2 border-[var(--status-available)] bg-[var(--status-available)]/10 text-[var(--status-available)] font-semibold'
                              : disabled
                                ? 'cursor-not-allowed text-[var(--ink-muted)]/40 line-through'
                                : partial
                                  ? 'bg-[var(--status-partial)]/12 text-[var(--surface-inverse)] hover:bg-[var(--status-partial)]/25'
                                  : 'bg-[var(--surface-tint)]/45 text-[var(--surface-inverse)] hover:bg-[var(--surface-tint)]'
                      }`}
                    >
                      <span>{dayNum}</span>
                      {partial && info && (
                        <span className="text-[9px] leading-none text-[var(--status-partial)]">
                          {info.availableUnits}/{info.totalUnits}
                        </span>
                      )}
                      {isCheckoutOnly && (
                        <span className="text-[8px] leading-none">out</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-[var(--surface-tint)]" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-[var(--status-partial)]/25" /> Limited units
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border-2 border-[var(--status-available)]" /> Check-out handover
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-[var(--accent-primary)]" /> Selected
        </span>
      </div>

      {/* Expandable Per-Unit Unavailable Breakdown */}
      {availability && availability.units.length > 0 && (
        <div className="border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => setShowPerUnit((s) => !s)}
            className="flex w-full items-center justify-between text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--surface-inverse)]"
          >
            <span>View unavailable nights by room unit</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showPerUnit ? 'rotate-180' : ''}`}
            />
          </button>
          {showPerUnit && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {availability.units.map((u) => (
                <div
                  key={u.unitId}
                  className="rounded-[10px] bg-[var(--surface-canvas)] p-3 text-xs"
                >
                  <p className="font-semibold text-[var(--surface-inverse)]">
                    {u.categoryName} · {u.displayName}
                  </p>
                  {u.occupiedIntervals.length === 0 ? (
                    <p className="mt-1 text-[var(--status-available)]">Open for these dates</p>
                  ) : (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Booked:{' '}
                      {u.occupiedIntervals.map((iv) => `${iv.start} → ${iv.end}`).join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
