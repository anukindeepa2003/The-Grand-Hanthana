import type { BookingStatus, Prisma } from '@prisma/client';

export interface OccupiedInterval {
  start: string;
  end: string;
  source?: 'BOOKING' | 'ROOM_BLOCK';
  bookingId?: string;
  bookingStatus?: BookingStatus;
  roomBlockId?: string;
}

export interface AvailabilityQueryOptions {
  now?: Date;
  tx?: Prisma.TransactionClient;
  excludeBookingId?: string;
}

export interface FreeRoomUnit {
  id: string;
  categoryId: string;
  unitCode: string;
  displayName: string;
  floorLabel: string | null;
  minAdjacentGapDays: number | null;
}

export type CalendarDayStatus =
  | 'DISABLED'
  | 'AVAILABLE'
  | 'PARTIAL'
  | 'FULLY_BOOKED';

export interface CalendarAvailabilityDay {
  date: string;
  status: CalendarDayStatus;
  occupiedUnits: number;
  totalUnits: number;
  availableUnits: number;
}

export interface CalendarUnitAvailability {
  unitId: string;
  unitCode: string;
  displayName: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  occupiedIntervals: Array<{ start: string; end: string }>;
}

export interface CalendarAvailabilityResponse {
  timezone: string;
  sameDayCutoffHour: number;
  todayDate: string;
  sameDayBookable: boolean;
  totalActiveUnits: number;
  days: CalendarAvailabilityDay[];
  units: CalendarUnitAvailability[];
}

export interface CategoryStayAvailability {
  categoryId: string;
  slug: string;
  name: string;
  totalActiveUnits: number;
  availableUnitsCount: number;
  isBookable: boolean;
}
