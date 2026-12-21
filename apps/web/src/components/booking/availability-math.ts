import { addDays, rangesOverlap } from '@hanthana/shared';
import type { CalendarAvailabilityResponse } from '@/lib/types';

export function isUnitContinuouslyFree(
  unit: CalendarAvailabilityResponse['units'][number],
  checkIn: string,
  checkOut: string,
): boolean {
  if (!checkIn || !checkOut || checkOut <= checkIn) return false;
  return !unit.occupiedIntervals.some((iv) =>
    rangesOverlap(checkIn, checkOut, iv.start, iv.end),
  );
}

/**
 * Returns the furthest valid check-out ISO date achievable by AT LEAST ONE single
 * physical unit continuously free from `checkIn` (no mid-stay room switches!).
 * Returns null if no unit is free on `checkIn`.
 */
export function getMaxContinuousCheckoutDate(
  units: CalendarAvailabilityResponse['units'],
  checkIn: string,
  horizonEnd: string,
): string | null {
  const freeOnCheckIn = units.filter((u) =>
    isUnitContinuouslyFree(u, checkIn, addDays(checkIn, 1)),
  );
  if (freeOnCheckIn.length === 0) return null;

  let maxCheckout = addDays(checkIn, 1);
  for (const unit of freeOnCheckIn) {
    // Earliest interval starting strictly after checkIn is this unit's checkout ceiling
    const nextOccupied = unit.occupiedIntervals
      .map((iv) => iv.start)
      .filter((start) => start > checkIn)
      .sort()[0];
    const unitMax = nextOccupied && nextOccupied < horizonEnd ? nextOccupied : horizonEnd;
    if (unitMax > maxCheckout) {
      maxCheckout = unitMax;
    }
  }
  return maxCheckout;
}

export function countContinuouslyFreeUnitsByCategory(
  units: CalendarAvailabilityResponse['units'],
  categoryId: string,
  checkIn: string,
  checkOut: string,
): number {
  return units.filter(
    (u) => u.categoryId === categoryId && isUnitContinuouslyFree(u, checkIn, checkOut),
  ).length;
}
