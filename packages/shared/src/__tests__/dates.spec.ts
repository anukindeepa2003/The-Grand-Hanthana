import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffNights,
  eachNight,
  getTodayInTimezone,
  isSameDayBookable,
  rangesOverlap,
} from '../dates';

describe('dates domain helpers', () => {
  describe('rangesOverlap (half-open [start, end))', () => {
    it('allows same-day checkout/checkin handover without overlap', () => {
      expect(
        rangesOverlap('2026-12-18', '2026-12-20', '2026-12-20', '2026-12-22'),
      ).toBe(false);
    });

    it('detects overlapping half-open stays', () => {
      expect(
        rangesOverlap('2026-12-18', '2026-12-21', '2026-12-20', '2026-12-22'),
      ).toBe(true);
    });

    it('detects containment overlap', () => {
      expect(
        rangesOverlap('2026-12-10', '2026-12-20', '2026-12-12', '2026-12-15'),
      ).toBe(true);
    });
  });

  describe('eachNight, addDays, diffNights', () => {
    it('enumerates nights across year boundary with zero UTC drift', () => {
      expect(eachNight('2026-12-30', '2027-01-02')).toEqual([
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
      ]);
    });

    it('returns empty array when checkOut <= checkIn', () => {
      expect(eachNight('2026-12-20', '2026-12-20')).toEqual([]);
      expect(eachNight('2026-12-21', '2026-12-20')).toEqual([]);
    });

    it('adds and subtracts days across leap year and month boundaries', () => {
      expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
      expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
      expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    });

    it('computes integer night differences', () => {
      expect(diffNights('2026-12-30', '2027-01-02')).toBe(3);
      expect(diffNights('2026-12-20', '2026-12-20')).toBe(0);
    });
  });

  describe('timezone & same-day cutoff (Asia/Colombo UTC+05:30)', () => {
    it('resolves Asia/Colombo date and hour accurately across UTC midnight', () => {
      // 2026-12-16T18:30:00Z is 2026-12-17 00:00 in Asia/Colombo
      const colomboMidnight = new Date('2026-12-16T18:30:00Z');
      expect(getTodayInTimezone('Asia/Colombo', colomboMidnight)).toEqual({
        date: '2026-12-17',
        hour: 0,
      });
    });

    it('enforces exact 09:00 Asia/Colombo same-day cutoff (Review Focus #5)', () => {
      // 03:29Z = 08:59 Asia/Colombo -> bookable
      expect(
        isSameDayBookable(
          '2026-12-16',
          9,
          'Asia/Colombo',
          new Date('2026-12-16T03:29:00Z'),
        ),
      ).toBe(true);

      // 03:30Z = 09:00 Asia/Colombo -> cutoff reached, not bookable
      expect(
        isSameDayBookable(
          '2026-12-16',
          9,
          'Asia/Colombo',
          new Date('2026-12-16T03:30:00Z'),
        ),
      ).toBe(false);
    });

    it('rejects past dates and allows future dates', () => {
      const now = new Date('2026-12-16T05:00:00Z'); // 10:30 Colombo
      expect(isSameDayBookable('2026-12-15', 9, 'Asia/Colombo', now)).toBe(false);
      expect(isSameDayBookable('2026-12-17', 9, 'Asia/Colombo', now)).toBe(true);
    });
  });
});
