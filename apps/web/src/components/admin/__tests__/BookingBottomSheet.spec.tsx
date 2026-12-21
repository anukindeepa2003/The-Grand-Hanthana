import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingBottomSheet, type AdminBookingItem } from '../BookingBottomSheet';

const SAMPLE_BOOKING: AdminBookingItem = {
  id: 'bk-1',
  bookingRef: 'GH-2026-0042',
  status: 'PENDING',
  source: 'DIRECT_WEBSITE',
  checkInDate: '2026-12-22',
  checkOutDate: '2026-12-25',
  nights: 3,
  adults: 2,
  children: 0,
  infants: 0,
  displayCurrency: 'USD',
  totalAmount: 225,
  holdExpiresAt: '2026-12-23T12:00:00.000Z',
  hasSyncConflict: false,
  guest: {
    id: 'g-1',
    fullName: 'Sarah Miller',
    email: 'sarah@example.com',
    whatsappNumber: '+447700900123',
    countryCode: 'GB',
  },
  allocations: [
    {
      id: 'al-1',
      roomCategory: { id: 'cat-1', name: 'Deluxe Double Room' },
      roomUnit: { id: 'u-1', unitCode: 'DLX-101', displayName: 'Deluxe #1' },
    },
  ],
};

describe('BookingBottomSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('approves booking, shows Email sent badge, and renders 1-tap WhatsApp confirmation link', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            booking: { ...SAMPLE_BOOKING, status: 'CONFIRMED', holdExpiresAt: null },
            emailResult: { sent: true },
            whatsappConfirmUrl: 'https://wa.me/447700900123?text=Confirmed%20GH-2026-0042',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const onUpdated = vi.fn();
    render(
      <BookingBottomSheet
        booking={SAMPLE_BOOKING}
        open={true}
        onClose={() => undefined}
        onUpdated={onUpdated}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /approve booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/email sent automatically/i)).toBeInTheDocument();
    });

    const waLink = screen.getByRole('link', { name: /send whatsapp confirmation/i });
    expect(waLink).toHaveAttribute(
      'href',
      'https://wa.me/447700900123?text=Confirmed%20GH-2026-0042',
    );
    expect(onUpdated).toHaveBeenCalled();
  });
});
