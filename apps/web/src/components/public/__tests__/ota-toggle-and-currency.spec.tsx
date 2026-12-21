import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CurrencyProvider, useCurrency } from '@/lib/currency-context';
import { OtaToggleCard } from '../OtaToggleCard';

function RatePreviewProbe() {
  const { tier, setTier, formatRoomRate } = useCurrency();
  const formatted = formatRoomRate(130, 35000);
  return (
    <div>
      <span data-testid="tier">{tier}</span>
      <span data-testid="primary-price">{formatted.primary}</span>
      <button type="button" onClick={() => setTier('RESIDENT')}>
        Switch Resident
      </button>
      <button type="button" onClick={() => setTier('INTERNATIONAL')}>
        Switch Intl
      </button>
    </div>
  );
}

describe('OtaToggleCard & CurrencyProvider', () => {
  it('renders nothing when admin OTA toggle is disabled', () => {
    const { container } = render(
      <OtaToggleCard
        adminEnabled={false}
        roomEnabled={true}
        bookingComUrl="https://www.booking.com/hotel/lk/the-grand-hanthana.html"
        roomName="Grand Deluxe Family Suite"
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when room OTA toggle is disabled or URL is missing', () => {
    const { container: c1 } = render(
      <OtaToggleCard
        adminEnabled={true}
        roomEnabled={false}
        bookingComUrl="https://www.booking.com/hotel/lk/the-grand-hanthana.html"
        roomName="Grand Deluxe Family Suite"
      />,
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <OtaToggleCard
        adminEnabled={true}
        roomEnabled={true}
        bookingComUrl={null}
        roomName="Grand Deluxe Family Suite"
      />,
    );
    expect(c2.firstChild).toBeNull();
  });

  it('reveals pre-filled Booking.com link when guest activates the user toggle', () => {
    render(
      <OtaToggleCard
        adminEnabled={true}
        roomEnabled={true}
        bookingComUrl="https://www.booking.com/hotel/lk/the-grand-hanthana.html"
        roomName="Deluxe Double Room"
        checkIn="2026-12-20"
        checkOut="2026-12-22"
        adults={2}
        childrenCount={1}
      />,
    );

    expect(screen.queryByRole('link', { name: /view on booking\.com/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /prefer booking\.com/i }));

    const link = screen.getByRole('link', { name: /view on booking\.com/i });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('href')).toContain('checkin=2026-12-20');
    expect(link.getAttribute('href')).toContain('checkout=2026-12-22');
    expect(link.getAttribute('href')).toContain('group_adults=2');
    expect(link.getAttribute('href')).toContain('group_children=1');
  });

  it('switches room starting prices cleanly between International USD and Resident LKR', () => {
    window.localStorage.clear();
    render(
      <CurrencyProvider enableResidentTier={true} usdToLkrRate={320}>
        <RatePreviewProbe />
      </CurrencyProvider>,
    );

    fireEvent.click(screen.getByText('Switch Intl'));
    expect(screen.getByTestId('tier')).toHaveTextContent('INTERNATIONAL');
    expect(screen.getByTestId('primary-price')).toHaveTextContent('$130');

    fireEvent.click(screen.getByText('Switch Resident'));
    expect(screen.getByTestId('tier')).toHaveTextContent('RESIDENT');
    expect(screen.getByTestId('primary-price')).toHaveTextContent('LKR 35,000');
  });
});
