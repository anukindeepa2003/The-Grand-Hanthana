import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DualMonthCalendar } from '../DualMonthCalendar';
import type { CalendarAvailabilityResponse } from '@/lib/types';

function makeAvailability(
  units: CalendarAvailabilityResponse['units'],
): CalendarAvailabilityResponse {
  // Build Dec 2026 days
  const days: CalendarAvailabilityResponse['days'] = [];
  for (let d = 1; d <= 31; d += 1) {
    const date = `2026-12-${String(d).padStart(2, '0')}`;
    const occupiedUnits = units.filter((u) =>
      u.occupiedIntervals.some((iv) => iv.start <= date && date < iv.end),
    ).length;
    const totalUnits = units.length;
    const availableUnits = Math.max(0, totalUnits - occupiedUnits);
    const status =
      date < '2026-12-10'
        ? 'DISABLED'
        : availableUnits === 0
          ? 'FULLY_BOOKED'
          : occupiedUnits > 0
            ? 'PARTIAL'
            : 'AVAILABLE';
    days.push({ date, status, occupiedUnits, totalUnits, availableUnits });
  }
  return {
    timezone: 'Asia/Colombo',
    sameDayCutoffHour: 9,
    todayDate: '2026-12-10',
    sameDayBookable: true,
    totalActiveUnits: units.length,
    days,
    units,
  };
}

describe('DualMonthCalendar (continuous single-unit & checkout handover)', () => {
  it('turns an immediately following fully-booked night into clickable CHECKOUT_ONLY and blocks dates past continuous single-unit reachability (Review Focus #1)', () => {
    // Staggered bookings:
    // Unit A booked Dec 12..14, Unit B booked Dec 10..12
    // On Dec 10: Unit A is free for Dec 10..12 ONLY (not Dec 10..14!)
    const availability = makeAvailability([
      {
        unitId: 'u-a',
        unitCode: 'DLX-101',
        displayName: 'Deluxe #1',
        categoryId: 'cat-1',
        categoryName: 'Deluxe Double Room',
        categorySlug: 'deluxe-double-room',
        occupiedIntervals: [{ start: '2026-12-12', end: '2026-12-14' }],
      },
      {
        unitId: 'u-b',
        unitCode: 'DLX-102',
        displayName: 'Deluxe #2',
        categoryId: 'cat-1',
        categoryName: 'Deluxe Double Room',
        categorySlug: 'deluxe-double-room',
        occupiedIntervals: [{ start: '2026-12-10', end: '2026-12-12' }],
      },
    ]);

    const onSelectRange = vi.fn();
    render(
      <DualMonthCalendar
        availability={availability}
        checkIn="2026-12-10"
        checkOut=""
        initialMonth="2026-12"
        onSelectRange={onSelectRange}
      />,
    );

    // Dec 12 is when Unit A's next booking starts -> valid 11 AM checkout handover!
    const dec12 = screen.getByTestId('cal-day-2026-12-12');
    expect(dec12).not.toBeDisabled();

    // Dec 14 requires a mid-stay room switch (Unit A -> Unit B) -> MUST be disabled!
    const dec14 = screen.getByTestId('cal-day-2026-12-14');
    expect(dec14).toBeDisabled();

    fireEvent.click(dec12);
    expect(onSelectRange).toHaveBeenCalledWith('2026-12-10', '2026-12-12');
  });
});
