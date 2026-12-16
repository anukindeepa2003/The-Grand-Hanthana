export interface BookingComUrlParams {
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  rooms?: number;
}

/**
 * Appends standard Booking.com search/pre-fill query parameters onto a property or room URL.
 */
export function buildBookingComUrl(
  baseUrl: string,
  params: BookingComUrlParams,
): string {
  const url = new URL(baseUrl);

  if (params.checkIn) {
    url.searchParams.set('checkin', params.checkIn);
  }
  if (params.checkOut) {
    url.searchParams.set('checkout', params.checkOut);
  }
  if (params.adults !== undefined) {
    url.searchParams.set('group_adults', String(params.adults));
  }
  if (params.children !== undefined) {
    url.searchParams.set('group_children', String(params.children));
  }
  if (params.rooms !== undefined) {
    url.searchParams.set('no_rooms', String(params.rooms));
  }

  return url.toString();
}
