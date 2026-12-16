import { createHash, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toIsoDateString } from '../rooms/rooms.service';

export function timingSafeTokenMatch(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length === actualBuf.length) {
    return timingSafeEqual(expectedBuf, actualBuf);
  }
  const expectedDigest = createHash('sha256').update(expectedBuf).digest();
  const actualDigest = createHash('sha256').update(actualBuf).digest();
  timingSafeEqual(expectedDigest, actualDigest);
  return false;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatUtcIcsTimestamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function toCompactIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

interface ExportEventItem {
  uid: string;
  startDate: string;
  endDate: string;
  summary: string;
}

function isBlockingPromotedStatus(
  booking:
    | { id: string; status: string; holdExpiresAt?: Date | string | null }
    | null
    | undefined,
  includePending: boolean,
  now: Date,
): boolean {
  if (!booking) {
    return false;
  }
  if (booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN') {
    return true;
  }
  if (
    includePending &&
    booking.status === 'PENDING' &&
    booking.holdExpiresAt !== null &&
    booking.holdExpiresAt !== undefined
  ) {
    return new Date(booking.holdExpiresAt).getTime() > now.getTime();
  }
  return false;
}

@Injectable()
export class IcalExportService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async exportFeedIcs(
    unitId: string,
    rawToken: string,
    options?: { now?: Date },
  ): Promise<{ ics: string; feedId: string; unitCode: string }> {
    const now = options?.now ?? new Date();
    const token = rawToken.endsWith('.ics') ? rawToken.slice(0, -4) : rawToken;

    if (!token || token.trim().length === 0) {
      throw new NotFoundException('iCal export feed not found');
    }

    const activeFeeds = await this.prisma.icalExportFeed.findMany({
      where: {
        roomUnitId: unitId,
        isActive: true,
      },
      include: {
        roomUnit: true,
      },
    });

    const matchedFeed = activeFeeds.find(
      (feed) =>
        feed.isActive !== false &&
        feed.roomUnit?.isActive !== false &&
        timingSafeTokenMatch(feed.exportToken, token),
    );

    if (!matchedFeed) {
      throw new NotFoundException('iCal export feed not found');
    }

    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const includePending = setting.includePendingInIcalExport === true;

    const [allocations, roomBlocks] = await Promise.all([
      this.prisma.bookingRoomAllocation.findMany({
        where: {
          roomUnitId: unitId,
          booking: {
            OR: [
              { status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
              ...(includePending
                ? [{ status: 'PENDING' as const, holdExpiresAt: { gt: now } }]
                : []),
            ],
          },
        },
        include: {
          booking: {
            select: {
              id: true,
              bookingRef: true,
              status: true,
              checkInDate: true,
              checkOutDate: true,
              holdExpiresAt: true,
              linkedRoomBlockId: true,
              linkedRoomBlock: {
                select: {
                  id: true,
                  icalFeedId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.roomBlock.findMany({
        where: {
          roomUnitId: unitId,
        },
        include: {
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

    const events: ExportEventItem[] = [];
    const emittedBookingIds = new Set<string>();

    for (const alloc of allocations) {
      const booking = alloc.booking;
      if (!booking || emittedBookingIds.has(booking.id)) {
        continue;
      }

      const isActive =
        booking.status === 'CONFIRMED' ||
        booking.status === 'CHECKED_IN' ||
        (includePending &&
          booking.status === 'PENDING' &&
          booking.holdExpiresAt !== null &&
          booking.holdExpiresAt !== undefined &&
          new Date(booking.holdExpiresAt).getTime() > now.getTime());

      if (!isActive) {
        continue;
      }

      // Prevent echo loop when an OTA block from this channel was promoted to a booking
      if (
        matchedFeed.excludeImportFeedId &&
        booking.linkedRoomBlock?.icalFeedId === matchedFeed.excludeImportFeedId
      ) {
        continue;
      }

      if (!matchedFeed.includeOtherOtaBlocks && booking.linkedRoomBlockId) {
        continue;
      }

      const startDate = toIsoDateString(booking.checkInDate);
      const endDate = toIsoDateString(booking.checkOutDate);
      if (endDate <= startDate) {
        continue;
      }

      emittedBookingIds.add(booking.id);
      events.push({
        uid: `booking-${booking.id}@grandhanthana.com`,
        startDate,
        endDate,
        summary: 'Reserved - The Grand Hanthana',
      });
    }

    for (const block of roomBlocks) {
      if (block.source === 'ICAL_IMPORT') {
        if (!matchedFeed.includeOtherOtaBlocks) {
          continue;
        }
        if (
          matchedFeed.excludeImportFeedId &&
          block.icalFeedId === matchedFeed.excludeImportFeedId
        ) {
          continue;
        }
        if (
          block.promotedBooking &&
          (emittedBookingIds.has(block.promotedBooking.id) ||
            isBlockingPromotedStatus(block.promotedBooking, includePending, now))
        ) {
          continue;
        }
      } else if (block.source !== 'MANUAL_ADMIN') {
        continue;
      }

      const startDate = toIsoDateString(block.startDate);
      const endDate = toIsoDateString(block.endDate);
      if (endDate <= startDate) {
        continue;
      }

      events.push({
        uid: `block-${block.id}@grandhanthana.com`,
        startDate,
        endDate,
        summary: 'Reserved - The Grand Hanthana',
      });
    }

    events.sort((a, b) => {
      if (a.startDate !== b.startDate) {
        return a.startDate < b.startDate ? -1 : 1;
      }
      if (a.endDate !== b.endDate) {
        return a.endDate < b.endDate ? -1 : 1;
      }
      return a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0;
    });

    const dtstamp = formatUtcIcsTimestamp(now);
    const unitLabel =
      matchedFeed.roomUnit?.displayName ??
      matchedFeed.roomUnit?.unitCode ??
      unitId;
    const calName = escapeIcsText(
      `${setting.propertyName} - ${unitLabel}`,
    );

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//The Grand Hanthana//Hotel Booking Platform//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${calName}`,
    ];

    for (const event of events) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${event.uid}`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;VALUE=DATE:${toCompactIcsDate(event.startDate)}`,
        `DTEND;VALUE=DATE:${toCompactIcsDate(event.endDate)}`,
        `SUMMARY:${event.summary}`,
        'STATUS:CONFIRMED',
        'END:VEVENT',
      );
    }

    lines.push('END:VCALENDAR', '');

    await this.prisma.icalExportFeed.update({
      where: { id: matchedFeed.id },
      data: { lastPolledAt: now },
    });

    return {
      ics: lines.join('\r\n'),
      feedId: matchedFeed.id,
      unitCode: matchedFeed.roomUnit?.unitCode ?? unitId,
    };
  }
}
