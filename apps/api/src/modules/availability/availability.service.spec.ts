import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

function makeSetting(overrides: Record<string, unknown> = {}) {
  return {
    id: 'default',
    timezone: 'Asia/Colombo',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    ...overrides,
  };
}

function makeUnit(overrides: Record<string, unknown> = {}) {
  return {
    id: 'unit-a',
    categoryId: 'cat-1',
    unitCode: 'HS-01',
    displayName: 'Hanthana Suite 01',
    floorLabel: '1st Floor',
    isActive: true,
    directBookingPaused: false,
    category: {
      id: 'cat-1',
      name: 'Hanthana Suite',
      slug: 'hanthana-suite',
      isPublished: true,
      sortOrder: 1,
    },
    ...overrides,
  };
}

function makeAllocation(overrides: {
  bookingId?: string;
  roomUnitId: string;
  status?: string;
  checkInDate: string;
  checkOutDate: string;
  holdExpiresAt?: Date | null;
}) {
  return {
    id: `alloc-${overrides.bookingId ?? 'b1'}-${overrides.roomUnitId}`,
    bookingId: overrides.bookingId ?? 'b1',
    roomUnitId: overrides.roomUnitId,
    booking: {
      id: overrides.bookingId ?? 'b1',
      status: overrides.status ?? 'CONFIRMED',
      checkInDate: new Date(`${overrides.checkInDate}T00:00:00.000Z`),
      checkOutDate: new Date(`${overrides.checkOutDate}T00:00:00.000Z`),
      holdExpiresAt: overrides.holdExpiresAt ?? null,
    },
  };
}

function makeRoomBlock(overrides: {
  id?: string;
  roomUnitId: string;
  startDate: string;
  endDate: string;
  promotedBooking?: {
    id: string;
    status: string;
    holdExpiresAt?: Date | null;
  } | null;
}) {
  return {
    id: overrides.id ?? 'blk-1',
    roomUnitId: overrides.roomUnitId,
    startDate: new Date(`${overrides.startDate}T00:00:00.000Z`),
    endDate: new Date(`${overrides.endDate}T00:00:00.000Z`),
    promotedBooking: overrides.promotedBooking ?? null,
  };
}

describe('AvailabilityService', () => {
  let prisma: {
    siteSetting: { findUnique: ReturnType<typeof vi.fn> };
    roomCategory: { findMany: ReturnType<typeof vi.fn> };
    roomUnit: { findMany: ReturnType<typeof vi.fn> };
    bookingRoomAllocation: { findMany: ReturnType<typeof vi.fn> };
    roomBlock: { findMany: ReturnType<typeof vi.fn> };
  };
  let service: AvailabilityService;
  let controller: AvailabilityController;

  beforeEach(() => {
    prisma = {
      siteSetting: {
        findUnique: vi.fn().mockResolvedValue(makeSetting()),
      },
      roomCategory: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      roomUnit: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      bookingRoomAllocation: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      roomBlock: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    service = new AvailabilityService(prisma as unknown as PrismaService);
    controller = new AvailabilityController(service);
  });

  it('Review Focus #1: prevents staggered multi-unit phantom availability across [checkIn, checkOut)', async () => {
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-01', displayName: 'Suite A' });
    const unitB = makeUnit({ id: 'unit-b', unitCode: 'HS-02', displayName: 'Suite B' });

    prisma.roomUnit.findMany.mockResolvedValue([unitA, unitB]);
    prisma.roomCategory.findMany.mockResolvedValue([
      {
        id: 'cat-1',
        slug: 'hanthana-suite',
        name: 'Hanthana Suite',
        isPublished: true,
        units: [{ id: 'unit-a' }, { id: 'unit-b' }],
      },
    ]);
    prisma.bookingRoomAllocation.findMany.mockResolvedValue([
      makeAllocation({
        bookingId: 'b-a',
        roomUnitId: 'unit-a',
        checkInDate: '2026-12-12',
        checkOutDate: '2026-12-14',
      }),
      makeAllocation({
        bookingId: 'b-b',
        roomUnitId: 'unit-b',
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-12',
      }),
    ]);

    const spanAll = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-10',
      '2026-12-14',
    );
    expect(spanAll).toEqual([]);

    const firstHalf = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-10',
      '2026-12-12',
    );
    expect(firstHalf.map((u) => u.id)).toEqual(['unit-a']);

    const secondHalf = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-12',
      '2026-12-14',
    );
    expect(secondHalf.map((u) => u.id)).toEqual(['unit-b']);

    const stayAvailability = await service.getAvailableCategoriesForStay({
      checkIn: '2026-12-10',
      checkOut: '2026-12-14',
    });
    expect(stayAvailability).toEqual([
      {
        categoryId: 'cat-1',
        slug: 'hanthana-suite',
        name: 'Hanthana Suite',
        totalActiveUnits: 2,
        availableUnitsCount: 0,
        isBookable: false,
      },
    ]);
  });

  it('supports same-day turnover handover (checkout 11:00 AM / checkin 2:00 PM) with zero overlap', async () => {
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-01' });
    prisma.roomUnit.findMany.mockResolvedValue([unitA]);
    prisma.bookingRoomAllocation.findMany.mockResolvedValue([
      makeAllocation({
        bookingId: 'b-1',
        roomUnitId: 'unit-a',
        checkInDate: '2026-12-18',
        checkOutDate: '2026-12-20',
      }),
    ]);

    const afterHandover = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-20',
      '2026-12-22',
    );
    expect(afterHandover.map((u) => u.id)).toEqual(['unit-a']);

    const beforeHandover = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-16',
      '2026-12-18',
    );
    expect(beforeHandover.map((u) => u.id)).toEqual(['unit-a']);
  });

  it('sorts continuously free units using Tetris-pack heuristic with deterministic unitCode tie-breaking', async () => {
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-02', displayName: 'Suite 2' });
    const unitB = makeUnit({ id: 'unit-b', unitCode: 'HS-03', displayName: 'Suite 3' });
    const unitC = makeUnit({ id: 'unit-c', unitCode: 'HS-01', displayName: 'Suite 1' });
    const unitD = makeUnit({ id: 'unit-d', unitCode: 'HS-04', displayName: 'Suite 4' });

    prisma.roomUnit.findMany.mockResolvedValue([unitB, unitA, unitD, unitC]);
    prisma.bookingRoomAllocation.findMany.mockResolvedValue([
      // Unit A: ends 2026-12-15 -> 0-day gap before check-in 2026-12-15
      makeAllocation({
        bookingId: 'b-a',
        roomUnitId: 'unit-a',
        checkInDate: '2026-12-12',
        checkOutDate: '2026-12-15',
      }),
      // Unit B: ends 2026-12-05 -> 10-day gap before check-in 2026-12-15
      makeAllocation({
        bookingId: 'b-b',
        roomUnitId: 'unit-b',
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-05',
      }),
      // Unit C: ends 2026-12-15 -> 0-day gap (same as Unit A, HS-01 < HS-02)
      makeAllocation({
        bookingId: 'b-c',
        roomUnitId: 'unit-c',
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-15',
      }),
      // Unit D: no nearby bookings within 30 days -> null gap (ranked last)
    ]);

    const ranked = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-15',
      '2026-12-17',
    );
    expect(ranked.map((u) => u.unitCode)).toEqual([
      'HS-01',
      'HS-02',
      'HS-03',
      'HS-04',
    ]);
    expect(ranked.map((u) => u.minAdjacentGapDays)).toEqual([0, 0, 10, null]);
  });

  it('ignores expired PENDING holds, deduplicates promoted RoomBlocks, honors excludeBookingId, and excludes paused/inactive units', async () => {
    const now = new Date('2026-12-16T03:00:00.000Z');
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-01' });
    const unitB = makeUnit({ id: 'unit-b', unitCode: 'HS-02' });
    const unitPaused = makeUnit({
      id: 'unit-paused',
      unitCode: 'HS-03',
      directBookingPaused: true,
    });
    const unitInactive = makeUnit({
      id: 'unit-inactive',
      unitCode: 'HS-04',
      isActive: false,
    });

    prisma.roomUnit.findMany.mockResolvedValue([
      unitA,
      unitB,
      unitPaused,
      unitInactive,
    ]);

    prisma.bookingRoomAllocation.findMany.mockResolvedValue([
      // Expired PENDING hold on unit-a -> ignored
      makeAllocation({
        bookingId: 'b-expired',
        roomUnitId: 'unit-a',
        status: 'PENDING',
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        holdExpiresAt: new Date('2026-12-16T02:59:59.000Z'),
      }),
      // Unexpired PENDING hold on unit-b -> occupies unit-b
      makeAllocation({
        bookingId: 'b-active-hold',
        roomUnitId: 'unit-b',
        status: 'PENDING',
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        holdExpiresAt: new Date('2026-12-16T04:00:00.000Z'),
      }),
    ]);

    prisma.roomBlock.findMany.mockResolvedValue([
      // Promoted block on unit-a already linked to an active CONFIRMED booking -> deduplicated
      makeRoomBlock({
        id: 'blk-promoted',
        roomUnitId: 'unit-a',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        promotedBooking: {
          id: 'b-promoted',
          status: 'CONFIRMED',
          holdExpiresAt: null,
        },
      }),
      // Promoted block whose booking was CANCELLED -> still counts as block if block remains
      makeRoomBlock({
        id: 'blk-cancelled-booking',
        roomUnitId: 'unit-b',
        startDate: '2026-12-24',
        endDate: '2026-12-26',
        promotedBooking: {
          id: 'b-cancelled',
          status: 'CANCELLED',
          holdExpiresAt: null,
        },
      }),
    ]);

    const freeDefault = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-20',
      '2026-12-22',
      { now },
    );
    expect(freeDefault.map((u) => u.id)).toEqual(['unit-a']);

    // Excluding active hold frees unit-b for admin booking edit; Tetris ranks unit-b first due to 2-day gap to Dec 24 block
    const freeExcluded = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-20',
      '2026-12-22',
      { now, excludeBookingId: 'b-active-hold' },
    );
    expect(freeExcluded.map((u) => u.id)).toEqual(['unit-b', 'unit-a']);
    expect(freeExcluded.map((u) => u.minAdjacentGapDays)).toEqual([2, null]);

    // Cancelled promoted booking's RoomBlock still blocks Dec 24-26 on unit-b
    const freeLate = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-24',
      '2026-12-26',
      { now },
    );
    expect(freeLate.map((u) => u.id)).toEqual(['unit-a']);
  });

  it('does not suppress RoomBlock linked to a PENDING booking with holdExpiresAt: null (matches active-hold rule)', async () => {
    const now = new Date('2026-12-16T03:00:00.000Z');
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-01' });
    prisma.roomUnit.findMany.mockResolvedValue([unitA]);
    prisma.roomBlock.findMany.mockResolvedValue([
      makeRoomBlock({
        id: 'blk-pending-null-expiry',
        roomUnitId: 'unit-a',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        promotedBooking: {
          id: 'b-pending-null',
          status: 'PENDING',
          holdExpiresAt: null,
        },
      }),
    ]);

    const occupied = await service.getOccupiedIntervalsByUnit(
      ['unit-a'],
      '2026-12-20',
      '2026-12-22',
      { now },
    );
    expect(occupied.get('unit-a')).toEqual([
      {
        start: '2026-12-20',
        end: '2026-12-22',
        source: 'ROOM_BLOCK',
        roomBlockId: 'blk-pending-null-expiry',
      },
    ]);

    const roomBlockWhere = prisma.roomBlock.findMany.mock.calls[0][0].where;
    expect(roomBlockWhere.NOT.promotedBooking.is.OR).toEqual([
      { status: { in: ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'] } },
      { status: 'PENDING', holdExpiresAt: { gt: now } },
    ]);

    const freeUnits = await service.findContinuouslyFreeUnits(
      'cat-1',
      '2026-12-20',
      '2026-12-22',
      { now },
    );
    expect(freeUnits).toEqual([]);
  });

  it('Review Focus #5: disables today at 09:00 Asia/Colombo (03:30Z) and keeps today bookable at 08:59 Asia/Colombo (03:29Z)', async () => {
    const unitA = makeUnit({ id: 'unit-a', unitCode: 'HS-01' });
    const unitB = makeUnit({ id: 'unit-b', unitCode: 'HS-02' });
    prisma.roomUnit.findMany.mockResolvedValue([unitA, unitB]);
    prisma.bookingRoomAllocation.findMany.mockResolvedValue([
      makeAllocation({
        bookingId: 'b-1',
        roomUnitId: 'unit-a',
        checkInDate: '2026-12-16',
        checkOutDate: '2026-12-17',
      }),
      makeAllocation({
        bookingId: 'b-2',
        roomUnitId: 'unit-a',
        checkInDate: '2026-12-18',
        checkOutDate: '2026-12-19',
      }),
      makeAllocation({
        bookingId: 'b-3',
        roomUnitId: 'unit-b',
        checkInDate: '2026-12-18',
        checkOutDate: '2026-12-19',
      }),
    ]);

    const afterCutoff = await service.getCalendarAvailability({
      from: '2026-12-15',
      to: '2026-12-20',
      now: new Date('2026-12-16T03:30:00.000Z'), // 09:00 Asia/Colombo
    });

    expect(afterCutoff.timezone).toBe('Asia/Colombo');
    expect(afterCutoff.sameDayCutoffHour).toBe(9);
    expect(afterCutoff.todayDate).toBe('2026-12-16');
    expect(afterCutoff.sameDayBookable).toBe(false);
    expect(afterCutoff.totalActiveUnits).toBe(2);
    expect(afterCutoff.days).toEqual([
      {
        date: '2026-12-15',
        status: 'DISABLED',
        occupiedUnits: 0,
        totalUnits: 2,
        availableUnits: 2,
      },
      {
        date: '2026-12-16',
        status: 'DISABLED',
        occupiedUnits: 1,
        totalUnits: 2,
        availableUnits: 1,
      },
      {
        date: '2026-12-17',
        status: 'AVAILABLE',
        occupiedUnits: 0,
        totalUnits: 2,
        availableUnits: 2,
      },
      {
        date: '2026-12-18',
        status: 'FULLY_BOOKED',
        occupiedUnits: 2,
        totalUnits: 2,
        availableUnits: 0,
      },
      {
        date: '2026-12-19',
        status: 'AVAILABLE',
        occupiedUnits: 0,
        totalUnits: 2,
        availableUnits: 2,
      },
    ]);
    expect(afterCutoff.units).toEqual([
      {
        unitId: 'unit-a',
        unitCode: 'HS-01',
        displayName: 'Hanthana Suite 01',
        categoryId: 'cat-1',
        categoryName: 'Hanthana Suite',
        categorySlug: 'hanthana-suite',
        occupiedIntervals: [
          { start: '2026-12-16', end: '2026-12-17' },
          { start: '2026-12-18', end: '2026-12-19' },
        ],
      },
      {
        unitId: 'unit-b',
        unitCode: 'HS-02',
        displayName: 'Hanthana Suite 01',
        categoryId: 'cat-1',
        categoryName: 'Hanthana Suite',
        categorySlug: 'hanthana-suite',
        occupiedIntervals: [{ start: '2026-12-18', end: '2026-12-19' }],
      },
    ]);

    const beforeCutoff = await service.getCalendarAvailability({
      from: '2026-12-16',
      to: '2026-12-18',
      now: new Date('2026-12-16T03:29:00.000Z'), // 08:59 Asia/Colombo
    });

    expect(beforeCutoff.sameDayBookable).toBe(true);
    expect(beforeCutoff.days[0]).toEqual({
      date: '2026-12-16',
      status: 'PARTIAL',
      occupiedUnits: 1,
      totalUnits: 2,
      availableUnits: 1,
    });
  });

  it('throws NotFoundException when SiteSetting is missing and BadRequestException on invalid controller queries', async () => {
    prisma.siteSetting.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.getCalendarAvailability({ from: '2026-12-16', to: '2026-12-20' }),
    ).rejects.toThrow(NotFoundException);

    await expect(
      controller.getCalendar({ from: '2026-12-20', to: '2026-12-18' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      controller.getUnits({ checkIn: 'invalid-date', checkOut: '2026-12-20' }),
    ).rejects.toThrow(BadRequestException);
  });
});
