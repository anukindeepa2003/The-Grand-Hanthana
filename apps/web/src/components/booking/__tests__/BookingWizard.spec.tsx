import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_BOOTSTRAP } from '@/lib/api';
import { BookingWizard } from '../BookingWizard';
import type { PublicRoomCategory } from '@/lib/types';

const SAMPLE_ROOMS: PublicRoomCategory[] = [
  {
    id: 'cat-suite',
    slug: 'grand-deluxe-family-suite',
    name: 'Grand Deluxe Family Suite',
    badgeLabel: 'SUITE',
    shortDescription: 'Panoramic corner suite',
    fullDescription: 'Panoramic corner suite with mountain views',
    sizeSqm: 55,
    bedConfig: 'King + Daybed',
    viewLabel: 'Mountain View',
    amenitiesJson: [],
    includedPerksJson: ['Breakfast'],
    intlBaseRateUsd: 130,
    intlBaseGuests: 2,
    intlMaxGuests: 4,
    intlExtraGuestRateUsd: 25,
    localBaseRateLkr: 35000,
    localBaseGuests: 2,
    localMaxGuests: 4,
    localExtraGuestRateLkr: 4500,
    bookingComUrl: 'https://www.booking.com/hotel/lk/the-grand-hanthana.html',
    otaToggleEnabled: true,
    activeUnitCount: 2,
    sortOrder: 1,
    metaTitle: 'Grand Deluxe Family Suite',
    metaDescription: 'Suite',
  },
  {
    id: 'cat-sup',
    slug: 'superior-double-room',
    name: 'Superior Double Room',
    badgeLabel: 'ROOM',
    shortDescription: 'Cozy mountain double',
    fullDescription: 'Cozy mountain double room',
    sizeSqm: 26,
    bedConfig: 'Double Bed',
    viewLabel: 'Garden View',
    amenitiesJson: [],
    includedPerksJson: ['Breakfast'],
    intlBaseRateUsd: 60,
    intlBaseGuests: 2,
    intlMaxGuests: 2,
    intlExtraGuestRateUsd: 15,
    localBaseRateLkr: 17000,
    localBaseGuests: 2,
    localMaxGuests: 2,
    localExtraGuestRateLkr: 3000,
    bookingComUrl: null,
    otaToggleEnabled: false,
    activeUnitCount: 1,
    sortOrder: 2,
    metaTitle: 'Superior Double Room',
    metaDescription: 'Room',
  },
];

describe('BookingWizard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders FallbackBookingCard when directBookingEnabled is false', () => {
    render(
      <BookingWizard
        settings={{
          ...FALLBACK_BOOTSTRAP.settings,
          directBookingEnabled: false,
          socialLinksJson: {
            ...FALLBACK_BOOTSTRAP.settings.socialLinksJson,
            bookingComPropertyUrl: 'https://www.booking.com/hotel/lk/the-grand-hanthana.html',
          },
        }}
        rooms={SAMPLE_ROOMS}
        mealPlans={[]}
        extras={[]}
        bookingTermsMarkdown="24-hour free provisional hold."
      />,
    );

    expect(
      screen.getByText(/direct online reservations are temporarily paused/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue on booking\.com/i })).toBeInTheDocument();
  });

  it('pre-populates room & adults from URL params, switches WhatsApp dial code by country, and enforces room capacity before Step 3', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/availability/calendar')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              timezone: 'Asia/Colombo',
              sameDayCutoffHour: 9,
              todayDate: '2026-12-10',
              sameDayBookable: true,
              totalActiveUnits: 3,
              days: [
                { date: '2026-12-20', status: 'AVAILABLE', occupiedUnits: 0, totalUnits: 3, availableUnits: 3 },
                { date: '2026-12-21', status: 'AVAILABLE', occupiedUnits: 0, totalUnits: 3, availableUnits: 3 },
                { date: '2026-12-22', status: 'AVAILABLE', occupiedUnits: 0, totalUnits: 3, availableUnits: 3 },
              ],
              units: [
                { unitId: 'u1', unitCode: 'S1', displayName: 'Suite #1', categoryId: 'cat-suite', categoryName: 'Grand Deluxe Family Suite', categorySlug: 'grand-deluxe-family-suite', occupiedIntervals: [] },
                { unitId: 'u2', unitCode: 'S2', displayName: 'Suite #2', categoryId: 'cat-suite', categoryName: 'Grand Deluxe Family Suite', categorySlug: 'grand-deluxe-family-suite', occupiedIntervals: [] },
                { unitId: 'u3', unitCode: 'D1', displayName: 'Superior #1', categoryId: 'cat-sup', categoryName: 'Superior Double Room', categorySlug: 'superior-double-room', occupiedIntervals: [] },
              ],
            }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/bookings/quote')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              checkInDate: '2026-12-20',
              checkOutDate: '2026-12-22',
              nights: 2,
              adults: 3,
              children: 0,
              infants: 0,
              countryCode: 'LK',
              pricingTier: 'RESIDENT',
              displayCurrency: 'LKR',
              secondaryCurrency: 'USD',
              exchangeRateUsed: 320,
              rooms: [],
              mealPlan: null,
              extras: [],
              promo: null,
              subtotalRooms: 70000,
              subtotalExtraGuests: 9000,
              subtotalMeals: 0,
              subtotalExtras: 0,
              discountAmount: 0,
              serviceChargePct: 10,
              serviceChargeAmount: 7900,
              totalAmount: 86900,
              secondaryCurrencyTotal: 271.56,
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response('{}', { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <BookingWizard
        settings={FALLBACK_BOOTSTRAP.settings}
        rooms={SAMPLE_ROOMS}
        mealPlans={[]}
        extras={[]}
        bookingTermsMarkdown="24-hour hold."
        initialParams={{
          room: 'superior-double-room',
          checkIn: '2026-12-20',
          checkOut: '2026-12-22',
          adults: 3,
        }}
      />,
    );

    // Step 1: Select Sri Lanka -> advances to Step 2
    const countrySelect = screen.getByLabelText(/country of residence/i);
    fireEvent.change(countrySelect, { target: { value: 'LK' } });
    fireEvent.click(screen.getByRole('button', { name: /choose rooms/i }));

    // Step 2: Superior Double has max 2 guests, but 3 adults requested -> capacity warning & next button disabled!
    await waitFor(() => {
      const warning = screen.getByText(/you need room capacity for/i);
      expect(warning.textContent).toMatch(/need room capacity for 3/i);
    });
    const toExtrasBtn = screen.getByRole('button', { name: /optional extras/i });
    expect(toExtrasBtn).toBeDisabled();

    // Add 1 Grand Deluxe Family Suite (capacity 4) -> warning clears & quote fetches with LK
    fireEvent.click(screen.getByLabelText(/add grand deluxe family suite/i));
    await waitFor(() => {
      expect(toExtrasBtn).not.toBeDisabled();
    });
    expect(
      fetchMock.mock.calls.some(
        ([u, init]) =>
          typeof u === 'string' &&
          u.includes('/bookings/quote') &&
          String((init as RequestInit)?.body ?? '').includes('"countryCode":"LK"'),
      ),
    ).toBe(true);

    // Proceed to Step 3 -> Skip -> Step 4 and verify WhatsApp dial code +94 auto-prefilled
    fireEvent.click(toExtrasBtn);
    fireEvent.click(screen.getByRole('button', { name: /skip extras/i }));
    const whatsappInput = screen.getByLabelText(/whatsapp number/i) as HTMLInputElement;
    expect(whatsappInput.value).toContain('+94');
  });
});
