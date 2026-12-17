import {
  IsoDateSchema,
  addDays,
  diffNights,
  getTodayInTimezone,
  rangesOverlap,
} from '@hanthana/shared';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  parseOrThrow,
  toIsoDateString,
  toUtcCalendarDate,
} from '../rooms/rooms.service';

const MAX_REPORT_DAYS = 731;

const ReportRangeQuerySchema = z
  .object({
    from: IsoDateSchema,
    to: IsoDateSchema,
  })
  .refine((d) => d.to > d.from, {
    message: 'to date must be after from date',
    path: ['to'],
  });

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function overlapNights(
  startIso: string,
  endIso: string,
  windowFrom: string,
  windowTo: string,
): number {
  const clippedStart = startIso > windowFrom ? startIso : windowFrom;
  const clippedEnd = endIso < windowTo ? endIso : windowTo;
  if (clippedEnd <= clippedStart) {
    return 0;
  }
  return diffNights(clippedStart, clippedEnd);
}

function neutralizeCsvFormula(raw: string): string {
  if (raw.length === 0) {
    return raw;
  }
  const first = raw[0];
  if (
    first === '=' ||
    first === '+' ||
    first === '-' ||
    first === '@' ||
    first === '\t' ||
    first === '\r' ||
    /^[ \t]+[=+\-@]/.test(raw)
  ) {
    return `'${raw}`;
  }
  return raw;
}

function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const safe = neutralizeCsvFormula(String(value));
  if (
    safe.includes(',') ||
    safe.includes('"') ||
    safe.includes('\r') ||
    safe.includes('\n')
  ) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function isUnexpiredPending(
  holdExpiresAt: Date | string | null | undefined,
  now: Date,
): boolean {
  if (holdExpiresAt === null || holdExpiresAt === undefined) {
    return false;
  }
  return new Date(holdExpiresAt).getTime() > now.getTime();
}

function formatAllocationSummary(
  allocations:
    | Array<{
        roomCategory?: { name: string } | null;
        roomUnit?: { unitCode: string } | null;
      }>
    | undefined,
): string {
  if (!allocations || allocations.length === 0) {
    return '';
  }
  return allocations
    .map((alloc) => {
      const cat = alloc.roomCategory?.name ?? 'Room';
      const unit = alloc.roomUnit?.unitCode ?? '';
      return unit ? `${cat} (${unit})` : cat;
    })
    .join('; ');
}

@Injectable()
export class ReportsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async getSummary(query: unknown, options?: { now?: Date }) {
    const parsed = parseOrThrow(ReportRangeQuerySchema, query ?? {});
    const spanNights = diffNights(parsed.from, parsed.to);
    if (spanNights > MAX_REPORT_DAYS) {
      throw new BadRequestException(
        `Report range cannot exceed ${MAX_REPORT_DAYS} days`,
      );
    }

    const now = options?.now ?? new Date();
    const fromDate = toUtcCalendarDate(parsed.from);
    const toDate = toUtcCalendarDate(parsed.to);

    const [setting, rawUnits, bookings, roomBlocks] = await Promise.all([
      this.prisma.siteSetting.findUnique({ where: { id: 'default' } }),
      this.prisma.roomUnit.findMany({
        where: { isActive: true },
        select: { id: true, unitCode: true, isActive: true },
      }),
      this.prisma.booking.findMany({
        where: {
          checkInDate: { lt: toDate },
          checkOutDate: { gt: fromDate },
        },
        include: {
          guest: {
            select: {
              id: true,
              fullName: true,
              email: true,
              whatsappNumber: true,
            },
          },
          allocations: {
            include: {
              roomCategory: { select: { id: true, name: true } },
              roomUnit: { select: { id: true, unitCode: true } },
            },
          },
        },
        orderBy: [{ checkInDate: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.roomBlock.findMany({
        where: {
          startDate: { lt: toDate },
          endDate: { gt: fromDate },
        },
        include: {
          promotedBooking: {
            select: { id: true, status: true, holdExpiresAt: true },
          },
        },
      }),
    ]);

    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const activeUnits = rawUnits.filter((u) => u.isActive !== false);
    const activeUnitIds = new Set(activeUnits.map((u) => u.id));
    const totalActiveUnitNights = activeUnits.length * spanNights;
    const defaultRate = Number(setting.usdToLkrRate);

    const countsByStatus: Record<string, number> = {
      PENDING: 0,
      CONFIRMED: 0,
      DECLINED: 0,
      CANCELLED: 0,
      EXPIRED: 0,
      CHECKED_IN: 0,
      CHECKED_OUT: 0,
    };
    const countsBySource: Record<string, number> = {
      DIRECT_WEBSITE: 0,
      MANUAL_ADMIN: 0,
      BOOKING_COM: 0,
      AIRBNB: 0,
      EXPEDIA: 0,
      OTHER: 0,
    };

    const arrivals: Array<{
      id: string;
      bookingRef: string;
      status: string;
      checkInDate: string;
      checkOutDate: string;
      guestName: string;
      roomsSummary: string;
    }> = [];
    const departures: Array<{
      id: string;
      bookingRef: string;
      status: string;
      checkInDate: string;
      checkOutDate: string;
      guestName: string;
      roomsSummary: string;
    }> = [];

    let confirmedBookingNights = 0;
    let provisionalPipelineNights = 0;
    let lkrTotal = 0;
    let usdTotal = 0;
    let normalizedTotalUsd = 0;
    let normalizedTotalLkr = 0;

    for (const booking of bookings) {
      const checkIn = toIsoDateString(booking.checkInDate);
      const checkOut = toIsoDateString(booking.checkOutDate);
      if (!rangesOverlap(checkIn, checkOut, parsed.from, parsed.to)) {
        continue;
      }

      countsByStatus[booking.status] =
        (countsByStatus[booking.status] ?? 0) + 1;
      countsBySource[booking.source] =
        (countsBySource[booking.source] ?? 0) + 1;

      const roomsCount = Math.max(1, booking.allocations?.length ?? 0);
      const nightsInWindow = overlapNights(
        checkIn,
        checkOut,
        parsed.from,
        parsed.to,
      );

      if (
        booking.status === 'CONFIRMED' ||
        booking.status === 'CHECKED_IN' ||
        booking.status === 'CHECKED_OUT'
      ) {
        confirmedBookingNights += nightsInWindow * roomsCount;

        const effectiveAmount = Number(
          booking.manualPriceOverrideAmount ?? booking.totalAmount,
        );
        const rawRate = Number(booking.exchangeRateUsed);
        const rate =
          Number.isFinite(rawRate) && rawRate > 0 ? rawRate : defaultRate;

        if (booking.displayCurrency === 'LKR') {
          lkrTotal += effectiveAmount;
          normalizedTotalLkr += effectiveAmount;
          normalizedTotalUsd += rate > 0 ? effectiveAmount / rate : 0;
        } else {
          usdTotal += effectiveAmount;
          normalizedTotalUsd += effectiveAmount;
          normalizedTotalLkr += effectiveAmount * rate;
        }
      } else if (
        booking.status === 'PENDING' &&
        isUnexpiredPending(booking.holdExpiresAt, now)
      ) {
        provisionalPipelineNights += nightsInWindow * roomsCount;
      }

      if (
        checkIn >= parsed.from &&
        checkIn < parsed.to &&
        ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(
          booking.status,
        )
      ) {
        arrivals.push({
          id: booking.id,
          bookingRef: booking.bookingRef,
          status: booking.status,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          guestName: booking.guest?.fullName ?? 'Guest',
          roomsSummary: formatAllocationSummary(booking.allocations),
        });
      }

      if (
        checkOut >= parsed.from &&
        checkOut < parsed.to &&
        ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(booking.status)
      ) {
        departures.push({
          id: booking.id,
          bookingRef: booking.bookingRef,
          status: booking.status,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          guestName: booking.guest?.fullName ?? 'Guest',
          roomsSummary: formatAllocationSummary(booking.allocations),
        });
      }
    }

    let maintenanceBlockNights = 0;
    let otaBlockNights = 0;
    const isForActiveUnit = (roomUnitId: string): boolean =>
      activeUnitIds.size === 0 || activeUnitIds.has(roomUnitId);

    for (const block of roomBlocks) {
      const startIso = toIsoDateString(block.startDate);
      const endIso = toIsoDateString(block.endDate);
      const blockNights = overlapNights(startIso, endIso, parsed.from, parsed.to);
      if (blockNights <= 0 || !isForActiveUnit(block.roomUnitId)) {
        continue;
      }

      if (block.source === 'MANUAL_ADMIN') {
        maintenanceBlockNights += blockNights;
      } else if (
        block.source === 'ICAL_IMPORT' &&
        (!block.promotedBooking ||
          !['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(
            block.promotedBooking.status,
          ))
      ) {
        otaBlockNights += blockNights;
      }
    }

    const availableCapacityNights = Math.max(
      1,
      totalActiveUnitNights - maintenanceBlockNights,
    );
    const occupiedNights = confirmedBookingNights + otaBlockNights;
    const occupancyPct =
      Math.round((occupiedNights / availableCapacityNights) * 10000) / 100;

    return {
      window: {
        from: parsed.from,
        to: parsed.to,
        nights: spanNights,
      },
      countsByStatus,
      countsBySource,
      arrivals,
      departures,
      occupancy: {
        activeUnitsCount: activeUnits.length,
        totalActiveUnitNights,
        maintenanceBlockNights,
        availableCapacityNights,
        confirmedBookingNights,
        otaBlockNights,
        occupiedNights,
        occupancyPct,
      },
      provisionalPipelineNights,
      revenue: {
        lkrTotal: roundMoney(lkrTotal),
        usdTotal: roundMoney(usdTotal),
        normalizedTotalUsd: roundMoney(normalizedTotalUsd),
        normalizedTotalLkr: roundMoney(normalizedTotalLkr),
      },
    };
  }

  async getOverview(options?: { now?: Date }) {
    const now = options?.now ?? new Date();
    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const todayIso = getTodayInTimezone(setting.timezone, now).date;
    const todayDate = toUtcCalendarDate(todayIso);
    const windowTo = addDays(todayIso, 30);

    const [
      summary30d,
      todayArrivalsRaw,
      todayDeparturesRaw,
      pendingHoldsCount,
      syncConflictsCount,
    ] = await Promise.all([
      this.getSummary({ from: todayIso, to: windowTo }, { now }),
      this.prisma.booking.findMany({
        where: {
          checkInDate: todayDate,
          status: { in: ['CONFIRMED', 'CHECKED_IN'] },
        },
        include: {
          guest: {
            select: {
              id: true,
              fullName: true,
              email: true,
              whatsappNumber: true,
            },
          },
          allocations: {
            include: {
              roomCategory: { select: { id: true, name: true } },
              roomUnit: { select: { id: true, unitCode: true } },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.booking.findMany({
        where: {
          checkOutDate: todayDate,
          status: { in: ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'] },
        },
        include: {
          guest: {
            select: {
              id: true,
              fullName: true,
              email: true,
              whatsappNumber: true,
            },
          },
          allocations: {
            include: {
              roomCategory: { select: { id: true, name: true } },
              roomUnit: { select: { id: true, unitCode: true } },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.booking.count({
        where: {
          status: 'PENDING',
          holdExpiresAt: { gt: now },
        },
      }),
      this.prisma.booking.count({
        where: {
          hasSyncConflict: true,
          status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        },
      }),
    ]);

    const serializeMovement = (b: (typeof todayArrivalsRaw)[number]) => ({
      id: b.id,
      bookingRef: b.bookingRef,
      status: b.status,
      checkInDate: toIsoDateString(b.checkInDate),
      checkOutDate: toIsoDateString(b.checkOutDate),
      nights: b.nights,
      guestName: b.guest?.fullName ?? 'Guest',
      guestWhatsapp: b.guest?.whatsappNumber ?? '',
      roomsSummary: formatAllocationSummary(b.allocations),
    });

    return {
      todayDate: todayIso,
      timezone: setting.timezone,
      window: summary30d.window,
      todayArrivals: todayArrivalsRaw.map(serializeMovement),
      todayDepartures: todayDeparturesRaw.map(serializeMovement),
      pendingHoldsCount,
      syncConflictsCount,
      occupancyPct30d: summary30d.occupancy.occupancyPct,
      occupancy30d: summary30d.occupancy,
      provisionalPipelineNights: summary30d.provisionalPipelineNights,
      bookingSourceCounts: summary30d.countsBySource,
      bookingStatusCounts: summary30d.countsByStatus,
      revenue30d: summary30d.revenue,
    };
  }

  async exportCsv(query: unknown): Promise<{
    csv: string;
    filename: string;
    from: string;
    to: string;
  }> {
    const parsed = parseOrThrow(ReportRangeQuerySchema, query ?? {});
    const spanNights = diffNights(parsed.from, parsed.to);
    if (spanNights > MAX_REPORT_DAYS) {
      throw new BadRequestException(
        `Report range cannot exceed ${MAX_REPORT_DAYS} days`,
      );
    }

    const fromDate = toUtcCalendarDate(parsed.from);
    const toDate = toUtcCalendarDate(parsed.to);

    const [setting, bookings] = await Promise.all([
      this.prisma.siteSetting.findUnique({ where: { id: 'default' } }),
      this.prisma.booking.findMany({
        where: {
          checkInDate: { lt: toDate },
          checkOutDate: { gt: fromDate },
        },
        include: {
          guest: true,
          mealPlan: true,
          allocations: {
            include: {
              roomCategory: { select: { name: true } },
              roomUnit: { select: { unitCode: true } },
            },
          },
        },
        orderBy: [{ checkInDate: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const defaultRate = Number(setting.usdToLkrRate);
    const headers = [
      'Booking Ref',
      'Status',
      'Source',
      'Check-In',
      'Check-Out',
      'Nights',
      'Guest Name',
      'Guest Email',
      'Guest WhatsApp',
      'Country',
      'Pricing Tier',
      'Rooms',
      'Meal Plan',
      'Currency',
      'Subtotal Rooms',
      'Discount',
      'Service Charge',
      'Total Amount',
      'Manual Override Amount',
      'Effective Total',
      'Exchange Rate Used',
      'Normalized USD',
      'Normalized LKR',
      'Sync Conflict',
      'Created At',
    ];

    const rows: string[] = [headers.map(formatCsvCell).join(',')];

    for (const booking of bookings) {
      const checkIn = toIsoDateString(booking.checkInDate);
      const checkOut = toIsoDateString(booking.checkOutDate);
      if (!rangesOverlap(checkIn, checkOut, parsed.from, parsed.to)) {
        continue;
      }

      const effective = Number(
        booking.manualPriceOverrideAmount ?? booking.totalAmount,
      );
      const rawRate = Number(booking.exchangeRateUsed);
      const rate =
        Number.isFinite(rawRate) && rawRate > 0 ? rawRate : defaultRate;
      const normalizedUsd =
        booking.displayCurrency === 'USD'
          ? effective
          : rate > 0
            ? effective / rate
            : 0;
      const normalizedLkr =
        booking.displayCurrency === 'LKR' ? effective : effective * rate;

      const row = [
        booking.bookingRef,
        booking.status,
        booking.source,
        checkIn,
        checkOut,
        booking.nights,
        booking.guest?.fullName ?? '',
        booking.guest?.email ?? '',
        booking.guest?.whatsappNumber ?? '',
        booking.countryCode,
        booking.pricingTier,
        formatAllocationSummary(booking.allocations),
        booking.mealPlan?.name ?? 'Room Only',
        booking.displayCurrency,
        Number(booking.subtotalRooms).toFixed(2),
        Number(booking.discountAmount).toFixed(2),
        Number(booking.serviceChargeAmount).toFixed(2),
        Number(booking.totalAmount).toFixed(2),
        booking.manualPriceOverrideAmount !== null &&
        booking.manualPriceOverrideAmount !== undefined
          ? Number(booking.manualPriceOverrideAmount).toFixed(2)
          : '',
        effective.toFixed(2),
        rate.toFixed(2),
        roundMoney(normalizedUsd).toFixed(2),
        roundMoney(normalizedLkr).toFixed(2),
        booking.hasSyncConflict ? 'YES' : 'NO',
        booking.createdAt ? new Date(booking.createdAt).toISOString() : '',
      ];

      rows.push(row.map(formatCsvCell).join(','));
    }

    return {
      csv: `${rows.join('\r\n')}\r\n`,
      filename: `grand-hanthana-bookings-${parsed.from}-to-${parsed.to}.csv`,
      from: parsed.from,
      to: parsed.to,
    };
  }
}
