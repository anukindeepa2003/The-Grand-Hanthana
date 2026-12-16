import {
  addDays,
  diffNights,
  eachNight,
  getTodayInTimezone,
  isSameDayBookable,
  isValidIsoDate,
  rangesOverlap,
} from '@hanthana/shared';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toIsoDateString, toUtcCalendarDate } from '../rooms/rooms.service';
import type {
  AvailabilityQueryOptions,
  CalendarAvailabilityDay,
  CalendarAvailabilityResponse,
  CalendarDayStatus,
  CalendarUnitAvailability,
  CategoryStayAvailability,
  FreeRoomUnit,
  OccupiedInterval,
} from './availability.types';

const TETRIS_LOOKAROUND_DAYS = 30;
const MAX_CALENDAR_RANGE_DAYS = 366;

interface PromotedBookingSummary {
  id: string;
  status: string;
  holdExpiresAt?: Date | string | null;
}

function isActivePromotedBooking(
  booking: PromotedBookingSummary | null | undefined,
  now: Date,
): boolean {
  if (!booking) {
    return false;
  }
  if (
    booking.status === 'CANCELLED' ||
    booking.status === 'DECLINED' ||
    booking.status === 'EXPIRED'
  ) {
    return false;
  }
  if (booking.status === 'PENDING') {
    if (booking.holdExpiresAt === null || booking.holdExpiresAt === undefined) {
      return true;
    }
    return new Date(booking.holdExpiresAt).getTime() > now.getTime();
  }
  return (
    booking.status === 'CONFIRMED' ||
    booking.status === 'CHECKED_IN' ||
    booking.status === 'CHECKED_OUT'
  );
}

function assertValidStayDates(start: string, end: string, label: string): number {
  if (!isValidIsoDate(start) || !isValidIsoDate(end)) {
    throw new BadRequestException(
      `Invalid ${label} date range: expected YYYY-MM-DD`,
    );
  }
  const nights = diffNights(start, end);
  if (nights <= 0) {
    throw new BadRequestException(
      `Invalid ${label} date range: end date must be after start date`,
    );
  }
  return nights;
}

@Injectable()
export class AvailabilityService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async getOccupiedIntervalsByUnit(
    unitIds: string[],
    from: string,
    to: string,
    options?: AvailabilityQueryOptions,
  ): Promise<Map<string, OccupiedInterval[]>> {
    if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
      throw new BadRequestException(
        'Invalid interval bounds: expected YYYY-MM-DD',
      );
    }

    const uniqueUnitIds = Array.from(new Set(unitIds));
    const intervalsByUnit = new Map<string, OccupiedInterval[]>();
    for (const unitId of uniqueUnitIds) {
      intervalsByUnit.set(unitId, []);
    }

    if (uniqueUnitIds.length === 0 || diffNights(from, to) <= 0) {
      return intervalsByUnit;
    }

    const db: PrismaService | Prisma.TransactionClient =
      options?.tx ?? this.prisma;
    const now = options?.now ?? new Date();
    const fromDate = toUtcCalendarDate(from);
    const toDate = toUtcCalendarDate(to);
    const unitIdSet = new Set(uniqueUnitIds);

    const [allocations, roomBlocks] = await Promise.all([
      db.bookingRoomAllocation.findMany({
        where: {
          roomUnitId: { in: uniqueUnitIds },
          booking: {
            ...(options?.excludeBookingId
              ? { id: { not: options.excludeBookingId } }
              : {}),
            checkInDate: { lt: toDate },
            checkOutDate: { gt: fromDate },
            OR: [
              { status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
              { status: 'PENDING', holdExpiresAt: { gt: now } },
            ],
          },
        },
        select: {
          roomUnitId: true,
          bookingId: true,
          booking: {
            select: {
              id: true,
              status: true,
              checkInDate: true,
              checkOutDate: true,
              holdExpiresAt: true,
            },
          },
        },
      }),
      db.roomBlock.findMany({
        where: {
          roomUnitId: { in: uniqueUnitIds },
          startDate: { lt: toDate },
          endDate: { gt: fromDate },
          NOT: {
            promotedBooking: {
              is: {
                OR: [
                  {
                    status: {
                      in: ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'],
                    },
                  },
                  { status: 'PENDING', holdExpiresAt: { gt: now } },
                  { status: 'PENDING', holdExpiresAt: null },
                ],
              },
            },
          },
        },
        select: {
          id: true,
          roomUnitId: true,
          startDate: true,
          endDate: true,
          promotedBooking: {
            select: {
              id: true,
              status: true,
              holdExpiresAt: true,
            },
          },
        },
      }),
    ]);

    for (const alloc of allocations) {
      if (!unitIdSet.has(alloc.roomUnitId) || !alloc.booking) {
        continue;
      }
      const bookingId = alloc.booking.id ?? alloc.bookingId;
      if (options?.excludeBookingId && bookingId === options.excludeBookingId) {
        continue;
      }
      const { status, holdExpiresAt } = alloc.booking;
      const isBlockingStatus =
        status === 'CONFIRMED' ||
        status === 'CHECKED_IN' ||
        (status === 'PENDING' &&
          holdExpiresAt !== null &&
          holdExpiresAt !== undefined &&
          new Date(holdExpiresAt).getTime() > now.getTime());
      if (!isBlockingStatus) {
        continue;
      }

      const start = toIsoDateString(alloc.booking.checkInDate);
      const end = toIsoDateString(alloc.booking.checkOutDate);
      if (!rangesOverlap(start, end, from, to)) {
        continue;
      }

      intervalsByUnit.get(alloc.roomUnitId)?.push({
        start,
        end,
        source: 'BOOKING',
        bookingId,
        bookingStatus: status,
      });
    }

    for (const block of roomBlocks) {
      if (!unitIdSet.has(block.roomUnitId)) {
        continue;
      }
      const promoted =
        block.promotedBooking ??
        (block as { linkedBooking?: PromotedBookingSummary | null })
          .linkedBooking;
      if (isActivePromotedBooking(promoted, now)) {
        continue;
      }

      const start = toIsoDateString(block.startDate);
      const end = toIsoDateString(block.endDate);
      if (!rangesOverlap(start, end, from, to)) {
        continue;
      }

      intervalsByUnit.get(block.roomUnitId)?.push({
        start,
        end,
        source: 'ROOM_BLOCK',
        roomBlockId: block.id,
      });
    }

    for (const intervals of intervalsByUnit.values()) {
      intervals.sort((a, b) => {
        if (a.start !== b.start) {
          return a.start < b.start ? -1 : 1;
        }
        if (a.end !== b.end) {
          return a.end < b.end ? -1 : 1;
        }
        return 0;
      });
    }

    return intervalsByUnit;
  }

  async findContinuouslyFreeUnits(
    categoryId: string,
    checkIn: string,
    checkOut: string,
    options?: AvailabilityQueryOptions,
  ): Promise<FreeRoomUnit[]> {
    assertValidStayDates(checkIn, checkOut, 'stay');

    const db: PrismaService | Prisma.TransactionClient =
      options?.tx ?? this.prisma;

    const rawUnits = await db.roomUnit.findMany({
      where: {
        categoryId,
        isActive: true,
        directBookingPaused: false,
      },
      orderBy: [{ unitCode: 'asc' }],
    });

    const activeUnits = rawUnits.filter(
      (unit) =>
        unit.categoryId === categoryId &&
        unit.isActive !== false &&
        unit.directBookingPaused !== true,
    );

    if (activeUnits.length === 0) {
      return [];
    }

    // Extend lookaround by 1 day beyond +/-30 so exact 30-day adjacent boundaries are still captured.
    const windowStart = addDays(checkIn, -(TETRIS_LOOKAROUND_DAYS + 1));
    const windowEnd = addDays(checkOut, TETRIS_LOOKAROUND_DAYS + 1);
    const occupiedByUnit = await this.getOccupiedIntervalsByUnit(
      activeUnits.map((u) => u.id),
      windowStart,
      windowEnd,
      options,
    );

    const freeUnits: FreeRoomUnit[] = [];

    for (const unit of activeUnits) {
      const intervals = occupiedByUnit.get(unit.id) ?? [];
      const hasOverlap = intervals.some((iv) =>
        rangesOverlap(iv.start, iv.end, checkIn, checkOut),
      );
      if (hasOverlap) {
        continue;
      }

      let minGap: number | null = null;
      for (const iv of intervals) {
        if (iv.end <= checkIn) {
          const gap = diffNights(iv.end, checkIn);
          if (
            gap >= 0 &&
            gap <= TETRIS_LOOKAROUND_DAYS &&
            (minGap === null || gap < minGap)
          ) {
            minGap = gap;
          }
        } else if (iv.start >= checkOut) {
          const gap = diffNights(checkOut, iv.start);
          if (
            gap >= 0 &&
            gap <= TETRIS_LOOKAROUND_DAYS &&
            (minGap === null || gap < minGap)
          ) {
            minGap = gap;
          }
        }
      }

      freeUnits.push({
        id: unit.id,
        categoryId: unit.categoryId,
        unitCode: unit.unitCode,
        displayName: unit.displayName,
        floorLabel: unit.floorLabel ?? null,
        minAdjacentGapDays: minGap,
      });
    }

    freeUnits.sort((a, b) => {
      const gapA = a.minAdjacentGapDays ?? Number.POSITIVE_INFINITY;
      const gapB = b.minAdjacentGapDays ?? Number.POSITIVE_INFINITY;
      if (gapA !== gapB) {
        return gapA - gapB;
      }
      if (a.unitCode !== b.unitCode) {
        return a.unitCode < b.unitCode ? -1 : 1;
      }
      return 0;
    });

    return freeUnits;
  }

  async getCalendarAvailability(params: {
    from: string;
    to: string;
    categoryId?: string;
    now?: Date;
  }): Promise<CalendarAvailabilityResponse> {
    const spanDays = assertValidStayDates(params.from, params.to, 'calendar');
    if (spanDays > MAX_CALENDAR_RANGE_DAYS) {
      throw new BadRequestException(
        `Calendar range cannot exceed ${MAX_CALENDAR_RANGE_DAYS} days`,
      );
    }

    const now = params.now ?? new Date();
    const [setting, rawUnits] = await Promise.all([
      this.prisma.siteSetting.findUnique({ where: { id: 'default' } }),
      this.prisma.roomUnit.findMany({
        where: {
          isActive: true,
          directBookingPaused: false,
          category: {
            isPublished: true,
            ...(params.categoryId ? { id: params.categoryId } : {}),
          },
        },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
              isPublished: true,
              sortOrder: true,
            },
          },
        },
        orderBy: [{ category: { sortOrder: 'asc' } }, { unitCode: 'asc' }],
      }),
    ]);

    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const activeUnits = rawUnits
      .filter(
        (unit) =>
          unit.isActive !== false &&
          unit.directBookingPaused !== true &&
          unit.category?.isPublished !== false &&
          (!params.categoryId || unit.categoryId === params.categoryId),
      )
      .sort((a, b) => {
        const orderA = a.category?.sortOrder ?? 0;
        const orderB = b.category?.sortOrder ?? 0;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
        if (a.unitCode !== b.unitCode) {
          return a.unitCode < b.unitCode ? -1 : 1;
        }
        return 0;
      });

    const occupiedByUnit = await this.getOccupiedIntervalsByUnit(
      activeUnits.map((u) => u.id),
      params.from,
      params.to,
      { now },
    );

    const today = getTodayInTimezone(setting.timezone, now);
    const sameDayBookable = isSameDayBookable(
      today.date,
      setting.sameDayCutoffHour,
      setting.timezone,
      now,
    );
    const totalActiveUnits = activeUnits.length;

    const days: CalendarAvailabilityDay[] = eachNight(params.from, params.to).map(
      (date) => {
        const nextDate = addDays(date, 1);
        let occupiedUnits = 0;

        for (const unit of activeUnits) {
          const intervals = occupiedByUnit.get(unit.id) ?? [];
          if (
            intervals.some((iv) =>
              rangesOverlap(iv.start, iv.end, date, nextDate),
            )
          ) {
            occupiedUnits += 1;
          }
        }

        const availableUnits = totalActiveUnits - occupiedUnits;
        let status: CalendarDayStatus;

        if (
          !isSameDayBookable(
            date,
            setting.sameDayCutoffHour,
            setting.timezone,
            now,
          )
        ) {
          status = 'DISABLED';
        } else if (totalActiveUnits === 0 || availableUnits === 0) {
          status = 'FULLY_BOOKED';
        } else if (occupiedUnits === 0) {
          status = 'AVAILABLE';
        } else {
          status = 'PARTIAL';
        }

        return {
          date,
          status,
          occupiedUnits,
          totalUnits: totalActiveUnits,
          availableUnits,
        };
      },
    );

    const units: CalendarUnitAvailability[] = activeUnits.map((unit) => ({
      unitId: unit.id,
      unitCode: unit.unitCode,
      displayName: unit.displayName,
      categoryId: unit.categoryId,
      categoryName: unit.category?.name ?? '',
      categorySlug: unit.category?.slug ?? '',
      occupiedIntervals: (occupiedByUnit.get(unit.id) ?? []).map((iv) => ({
        start: iv.start,
        end: iv.end,
      })),
    }));

    return {
      timezone: setting.timezone,
      sameDayCutoffHour: setting.sameDayCutoffHour,
      todayDate: today.date,
      sameDayBookable,
      totalActiveUnits,
      days,
      units,
    };
  }

  async getAvailableCategoriesForStay(params: {
    checkIn: string;
    checkOut: string;
    now?: Date;
  }): Promise<CategoryStayAvailability[]> {
    assertValidStayDates(params.checkIn, params.checkOut, 'stay');

    const categories = await this.prisma.roomCategory.findMany({
      where: { isPublished: true },
      include: {
        units: {
          where: { isActive: true, directBookingPaused: false },
          select: { id: true, isActive: true, directBookingPaused: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const publishedCategories = categories.filter(
      (cat) => cat.isPublished !== false,
    );

    return Promise.all(
      publishedCategories.map(async (category) => {
        const freeUnits = await this.findContinuouslyFreeUnits(
          category.id,
          params.checkIn,
          params.checkOut,
          { now: params.now },
        );
        const totalActiveUnits = Array.isArray(category.units)
          ? category.units.filter(
              (u) => u.isActive !== false && u.directBookingPaused !== true,
            ).length
          : freeUnits.length;

        return {
          categoryId: category.id,
          slug: category.slug,
          name: category.name,
          totalActiveUnits,
          availableUnitsCount: freeUnits.length,
          isBookable: freeUnits.length > 0,
        };
      }),
    );
  }
}
