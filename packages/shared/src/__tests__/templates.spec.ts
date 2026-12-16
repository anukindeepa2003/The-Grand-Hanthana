import { describe, expect, it } from 'vitest';
import { buildBookingComUrl } from '../booking-com';
import { COUNTRIES } from '../countries';
import { buildWhatsAppUrl, renderTemplate } from '../templates';

describe('templates, Booking.com URL builder & countries', () => {
  it('renders {{var}} tokens and strips unknown tokens safely', () => {
    expect(
      renderTemplate('Ref {{bookingRef}} - {{guestName}} {{unknown}}', {
        bookingRef: 'GH-2026-0001',
        guestName: 'Amal',
      }),
    ).toBe('Ref GH-2026-0001 - Amal ');
  });

  it('builds wa.me URL with normalized digits and URL-encoded text', () => {
    expect(buildWhatsAppUrl('+94 71 023 2344', 'Hello')).toBe(
      'https://wa.me/94710232344?text=Hello',
    );
    expect(buildWhatsAppUrl('+94 71 023 2344', 'Ref GH-2026-0001 & confirmed')).toBe(
      'https://wa.me/94710232344?text=Ref%20GH-2026-0001%20%26%20confirmed',
    );
  });

  it('builds pre-filled Booking.com redirect URL with standard OTA query params', () => {
    const url = buildBookingComUrl(
      'https://www.booking.com/hotel/lk/the-grand-hanthana.html',
      {
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        adults: 2,
        children: 1,
        rooms: 1,
      },
    );
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://www.booking.com/hotel/lk/the-grand-hanthana.html',
    );
    expect(parsed.searchParams.get('checkin')).toBe('2026-12-20');
    expect(parsed.searchParams.get('checkout')).toBe('2026-12-22');
    expect(parsed.searchParams.get('group_adults')).toBe('2');
    expect(parsed.searchParams.get('group_children')).toBe('1');
    expect(parsed.searchParams.get('no_rooms')).toBe('1');
  });

  it('provides comprehensive 200+ ISO-2 countries with frequent markets flagged', () => {
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(200);
    const frequentCodes = COUNTRIES.filter((c) => c.frequent).map((c) => c.code);
    for (const code of ['LK', 'GB', 'DE', 'FR', 'US', 'AU', 'IN', 'NL']) {
      expect(frequentCodes).toContain(code);
    }
  });
});
