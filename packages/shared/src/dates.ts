const MS_PER_DAY = 86_400_000;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates and parses a calendar date string (YYYY-MM-DD) as UTC midnight ms.
 */
function parseUtcDateMs(isoDate: string): number {
  if (!ISO_DATE_REGEX.test(isoDate)) {
    throw new RangeError(`Invalid ISO calendar date: "${isoDate}"`);
  }

  const parts = isoDate.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new RangeError(`Non-existent calendar date: "${isoDate}"`);
  }

  return ms;
}

function formatUtcDate(ms: number): string {
  const d = new Date(ms);
  const year = String(d.getUTCFullYear()).padStart(4, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns true if the string is a valid calendar YYYY-MM-DD date.
 */
export function isValidIsoDate(value: string): boolean {
  try {
    parseUtcDateMs(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Adds (or subtracts) integer calendar days using pure UTC date math.
 */
export function addDays(isoDate: string, days: number): string {
  if (!Number.isInteger(days)) {
    throw new RangeError(`days must be an integer, received ${days}`);
  }
  const ms = parseUtcDateMs(isoDate);
  return formatUtcDate(ms + days * MS_PER_DAY);
}

/**
 * Returns the signed integer night difference (checkOut - checkIn).
 */
export function diffNights(checkIn: string, checkOut: string): number {
  const startMs = parseUtcDateMs(checkIn);
  const endMs = parseUtcDateMs(checkOut);
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

/**
 * Enumerates every occupied night YYYY-MM-DD in the half-open interval [checkIn, checkOut).
 */
export function eachNight(checkIn: string, checkOut: string): string[] {
  const nights = diffNights(checkIn, checkOut);
  if (nights <= 0) {
    return [];
  }

  const startMs = parseUtcDateMs(checkIn);
  const result: string[] = [];
  for (let i = 0; i < nights; i += 1) {
    result.push(formatUtcDate(startMs + i * MS_PER_DAY));
  }
  return result;
}

/**
 * Checks whether two half-open calendar intervals [startA, endA) and [startB, endB) overlap.
 * Same-day checkout/checkin handover (endA === startB or endB === startA) does not overlap.
 */
export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a0 = parseUtcDateMs(startA);
  const a1 = parseUtcDateMs(endA);
  const b0 = parseUtcDateMs(startB);
  const b1 = parseUtcDateMs(endB);

  if (a0 >= a1 || b0 >= b1) {
    return false;
  }

  return a0 < b1 && b0 < a1;
}

/**
 * Resolves the current calendar date (YYYY-MM-DD) and 0..23 hour in the given IANA timezone.
 */
export function getTodayInTimezone(
  tz: string,
  now: Date = new Date(),
): { date: string; hour: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(now);
  const map = new Map<string, string>();
  for (const part of parts) {
    map.set(part.type, part.value);
  }

  const year = map.get('year');
  const month = map.get('month');
  const day = map.get('day');
  const rawHour = Number(map.get('hour'));
  if (!year || !month || !day || Number.isNaN(rawHour)) {
    throw new Error(`Unable to format date for timezone "${tz}"`);
  }

  return {
    date: `${year}-${month}-${day}`,
    hour: rawHour === 24 ? 0 : rawHour,
  };
}

/**
 * Returns true if checkIn is bookable in the property timezone given the same-day cutoff hour.
 * Past dates return false; future dates return true; today requires current hour < cutoffHour.
 */
export function isSameDayBookable(
  checkIn: string,
  cutoffHour: number,
  tz: string,
  now: Date = new Date(),
): boolean {
  parseUtcDateMs(checkIn);
  const today = getTodayInTimezone(tz, now);

  if (checkIn < today.date) {
    return false;
  }
  if (checkIn > today.date) {
    return true;
  }
  return today.hour < cutoffHour;
}
