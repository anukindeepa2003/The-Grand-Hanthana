import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let prisma: {
    siteSetting: { findUnique: ReturnType<typeof vi.fn> };
    roomUnit: { findMany: ReturnType<typeof vi.fn> };
    booking: { findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
    roomBlock: { findMany: ReturnType<typeof vi.fn> };
  };
  let service: ReportsService;

  beforeEach(() => {
    prisma = {
      siteSetting: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'default',
          timezone: 'Asia/Colombo',
          usdToLkrRate: '320.00',
        }),
      },
      roomUnit: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'unit-1', unitCode: 'DLX-01', isActive: true, directBookingPaused: false },
          { id: 'unit-2', unitCode: 'DLX-02', isActive: true, directBookingPaused: false },
        ]),
      },
      booking: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      roomBlock: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    service = new ReportsService(prisma as unknown as PrismaService);
  });

  it('computes dual-currency revenue accurately using each booking snapshotted exchangeRateUsed and manualPriceOverrideAmount', async () => {
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'bk-lkr',
        bookingRef: 'GH-2026-LKR1',
        status: 'CONFIRMED',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-10T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-12T00:00:00.000Z'),
        nights: 2,
        displayCurrency: 'LKR',
        totalAmount: '32000.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a1', roomUnitId: 'unit-1' }],
        guest: { fullName: 'Nimal Perera', email: 'nimal@example.lk', whatsappNumber: '+94771234567' },
      },
      {
        id: 'bk-usd',
        bookingRef: 'GH-2026-USD1',
        status: 'CHECKED_IN',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-14T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-16T00:00:00.000Z'),
        nights: 2,
        displayCurrency: 'USD',
        totalAmount: '250.00',
        manualPriceOverrideAmount: '200.00',
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a2', roomUnitId: 'unit-2' }],
        guest: { fullName: 'Elena Vance', email: 'elena@example.com', whatsappNumber: '+447700900123' },
      },
      {
        id: 'bk-pending',
        bookingRef: 'GH-2026-PND1',
        status: 'PENDING',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-18T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-20T00:00:00.000Z'),
        nights: 2,
        holdExpiresAt: new Date('2026-12-18T00:00:00.000Z'),
        displayCurrency: 'USD',
        totalAmount: '400.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a3', roomUnitId: 'unit-1' }],
        guest: { fullName: 'Provisional Guest', email: 'p@example.com', whatsappNumber: '+12025550100' },
      },
    ]);

    const summary = await service.getSummary(
      { from: '2026-12-01', to: '2026-12-21' },
      { now: new Date('2026-12-17T00:00:00.000Z') },
    );

    expect(summary.revenue).toEqual({
      lkrTotal: 32000,
      usdTotal: 200,
      normalizedTotalUsd: 300,
      normalizedTotalLkr: 96000,
    });
    expect(summary.provisionalPipelineNights).toBe(2);
  });

  it('excludes MANUAL_ADMIN maintenance block nights from occupancy denominator and keeps PENDING holds in provisionalPipelineNights', async () => {
    // 2 units * 10 nights = 20 unit-nights; 4 maintenance nights -> denominator = 16
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'bk-1',
        bookingRef: 'GH-2026-B1',
        status: 'CONFIRMED',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-02T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-06T00:00:00.000Z'),
        nights: 4,
        displayCurrency: 'USD',
        totalAmount: '400.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a1', roomUnitId: 'unit-1' }],
      },
      {
        id: 'bk-pending',
        bookingRef: 'GH-2026-P1',
        status: 'PENDING',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-06T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-09T00:00:00.000Z'),
        nights: 3,
        holdExpiresAt: new Date('2026-12-05T00:00:00.000Z'),
        displayCurrency: 'USD',
        totalAmount: '300.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a2', roomUnitId: 'unit-2' }],
      },
    ]);

    prisma.roomBlock.findMany.mockResolvedValueOnce([
      {
        id: 'blk-maint',
        roomUnitId: 'unit-1',
        source: 'MANUAL_ADMIN',
        startDate: new Date('2026-12-06T00:00:00.000Z'),
        endDate: new Date('2026-12-10T00:00:00.000Z'),
        promotedBooking: null,
      },
      {
        id: 'blk-ota',
        roomUnitId: 'unit-2',
        source: 'ICAL_IMPORT',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-05T00:00:00.000Z'),
        promotedBooking: null,
      },
      {
        // Promoted ICAL_IMPORT block must NOT be double counted with its CONFIRMED booking
        id: 'blk-promoted',
        roomUnitId: 'unit-1',
        source: 'ICAL_IMPORT',
        startDate: new Date('2026-12-02T00:00:00.000Z'),
        endDate: new Date('2026-12-06T00:00:00.000Z'),
        promotedBooking: { id: 'bk-1', status: 'CONFIRMED', holdExpiresAt: null },
      },
    ]);

    const summary = await service.getSummary(
      { from: '2026-12-01', to: '2026-12-11' },
      { now: new Date('2026-12-01T00:00:00.000Z') },
    );

    expect(summary.occupancy.totalActiveUnitNights).toBe(20);
    expect(summary.occupancy.maintenanceBlockNights).toBe(4);
    expect(summary.occupancy.availableCapacityNights).toBe(16);
    expect(summary.occupancy.occupiedNights).toBe(8);
    expect(summary.occupancy.occupancyPct).toBe(50);
    expect(summary.provisionalPipelineNights).toBe(3);
  });

  it('exportCsv formats RFC 4180 CSV and neutralizes formula-injection cells starting with =, +, -, @', async () => {
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'bk-csv',
        bookingRef: 'GH-2026-CSV1',
        status: 'CONFIRMED',
        source: 'DIRECT_WEBSITE',
        checkInDate: new Date('2026-12-10T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-12T00:00:00.000Z'),
        nights: 2,
        countryCode: 'US',
        pricingTier: 'INTERNATIONAL',
        displayCurrency: 'USD',
        subtotalRooms: '200.00',
        discountAmount: '0.00',
        serviceChargeAmount: '0.00',
        totalAmount: '200.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        guest: {
          fullName: '=CMD("calc")',
          email: '@attacker.com',
          whatsappNumber: '+94771234567',
        },
        mealPlan: { name: 'Bed & Breakfast' },
        allocations: [
          {
            roomCategory: { name: 'Deluxe, Valley View' },
            roomUnit: { unitCode: 'DLX-01' },
          },
        ],
      },
    ]);

    const { csv } = await service.exportCsv({
      from: '2026-12-01',
      to: '2026-12-31',
    });

    const lines = csv.split('\r\n');
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(csv).toContain("'=CMD(\"\"calc\"\")");
    expect(csv).toContain("'@attacker.com");
    expect(csv).toContain("'+94771234567");
    expect(csv).toContain('"Deluxe, Valley View (DLX-01)"');
  });

  it('getOverview returns today arrivals/departures, active pending holds, sync conflicts, and 30-day summary metrics', async () => {
    const now = new Date('2026-12-17T06:00:00.000Z'); // 2026-12-17 11:30 Asia/Colombo
    prisma.booking.findMany
      // 30-day window query inside getSummary
      .mockResolvedValueOnce([
        {
          id: 'bk-arr',
          bookingRef: 'GH-2026-ARR1',
          status: 'CONFIRMED',
          source: 'DIRECT_WEBSITE',
          checkInDate: new Date('2026-12-17T00:00:00.000Z'),
          checkOutDate: new Date('2026-12-19T00:00:00.000Z'),
          nights: 2,
          displayCurrency: 'USD',
          totalAmount: '300.00',
          manualPriceOverrideAmount: null,
          exchangeRateUsed: '320.00',
          hasSyncConflict: false,
          allocations: [{ id: 'a1', roomUnitId: 'unit-1' }],
        },
      ])
      // today arrivals
      .mockResolvedValueOnce([
        {
          id: 'bk-arr',
          bookingRef: 'GH-2026-ARR1',
          status: 'CONFIRMED',
          checkInDate: new Date('2026-12-17T00:00:00.000Z'),
          checkOutDate: new Date('2026-12-19T00:00:00.000Z'),
          nights: 2,
          guest: { fullName: 'Arrival Guest' },
          allocations: [],
        },
      ])
      // today departures
      .mockResolvedValueOnce([]);

    prisma.booking.count
      .mockResolvedValueOnce(3) // pendingHoldsCount
      .mockResolvedValueOnce(1); // syncConflictsCount

    const overview = await service.getOverview({ now });

    expect(overview.todayDate).toBe('2026-12-17');
    expect(overview.todayArrivals).toHaveLength(1);
    expect(overview.todayDepartures).toHaveLength(0);
    expect(overview.pendingHoldsCount).toBe(3);
    expect(overview.syncConflictsCount).toBe(1);
    expect(overview.revenue30d).toEqual({
      lkrTotal: 0,
      usdTotal: 300,
      normalizedTotalUsd: 300,
      normalizedTotalLkr: 96000,
    });
    expect(overview.occupancyPct30d).toBeGreaterThan(0);
  });

  it('counts ICAL_IMPORT blocks linked to a CANCELLED promoted booking in otaBlockNights', async () => {
    prisma.roomUnit.findMany.mockResolvedValueOnce([
      { id: 'unit-1', unitCode: 'DLX-01', isActive: true, directBookingPaused: false },
    ]);
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'bk-cancelled',
        bookingRef: 'GH-2026-CANC',
        status: 'CANCELLED',
        source: 'BOOKING_COM',
        checkInDate: new Date('2026-12-01T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-04T00:00:00.000Z'),
        nights: 3,
        displayCurrency: 'USD',
        totalAmount: '300.00',
        manualPriceOverrideAmount: null,
        exchangeRateUsed: '320.00',
        hasSyncConflict: false,
        allocations: [{ id: 'a1', roomUnitId: 'unit-1' }],
      },
    ]);
    prisma.roomBlock.findMany.mockResolvedValueOnce([
      {
        id: 'blk-ota-cancelled-promo',
        roomUnitId: 'unit-1',
        source: 'ICAL_IMPORT',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-04T00:00:00.000Z'),
        promotedBooking: { id: 'bk-cancelled', status: 'CANCELLED', holdExpiresAt: null },
      },
    ]);

    const summary = await service.getSummary({
      from: '2026-12-01',
      to: '2026-12-11',
    });

    expect(summary.occupancy.otaBlockNights).toBe(3);
    expect(summary.occupancy.occupiedNights).toBe(3);
    expect(summary.occupancy.occupancyPct).toBe(30);
  });
});
