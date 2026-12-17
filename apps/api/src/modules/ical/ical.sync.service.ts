import { createHash, randomBytes } from 'node:crypto';
import {
  addDays,
  diffNights,
  getTodayInTimezone,
  rangesOverlap,
} from '@hanthana/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { IcalChannel, IcalSyncTrigger, Prisma } from '@prisma/client';
import ical, { type VEvent } from 'node-ical';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { SsrfValidator } from '../../common/network/ssrf.validator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import {
  type BookingNotificationContext,
  NotificationsService,
} from '../notifications/notifications.service';
import {
  isPrismaErrorCode,
  parseOrThrow,
  toIsoDateString,
  toUtcCalendarDate,
} from '../rooms/rooms.service';

const MAX_ICS_BYTES = 5 * 1024 * 1024;
const RECURRENCE_LOOKAHEAD_DAYS = 365;

const IcalChannelSchema = z.enum([
  'BOOKING_COM',
  'AIRBNB',
  'EXPEDIA',
  'AGODA',
  'OTHER',
]);

const CreateExportFeedSchema = z.object({
  roomUnitId: z.string().trim().min(1),
  channelLabel: z.string().trim().min(1).max(100),
  excludeImportFeedId: z.string().trim().min(1).nullable().optional(),
  includeOtherOtaBlocks: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const CreateImportFeedSchema = z.object({
  roomUnitId: z.string().trim().min(1),
  channelName: IcalChannelSchema,
  label: z.string().trim().min(1).max(120),
  feedUrl: z.string().trim().url().max(2000),
  isActive: z.boolean().default(true),
});

const UpdateImportFeedSchema = z
  .object({
    channelName: IcalChannelSchema.optional(),
    label: z.string().trim().min(1).max(120).optional(),
    feedUrl: z.string().trim().url().max(2000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const ManualSyncBodySchema = z
  .object({
    feedId: z.string().trim().min(1).optional(),
    unpauseOnSuccess: z.boolean().optional(),
  })
  .optional();

const SyncLogsQuerySchema = z.object({
  feedId: z.string().trim().min(1).optional(),
  roomUnitId: z.string().trim().min(1).optional(),
  status: z.enum(['SUCCESS', 'PARTIAL', 'ERROR']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export interface ParsedIcsEvent {
  externalUid: string;
  startDate: string;
  endDate: string;
  summary: string;
}

export interface IcalFeedSyncResult {
  feedId: string;
  roomUnitId: string;
  unitCode: string;
  channelName: string;
  status: 'SUCCESS' | 'ERROR';
  eventsFound: number;
  blocksCreated: number;
  blocksUpdated: number;
  blocksRemoved: number;
  reassignedCount: number;
  conflictCount: number;
  unitPaused: boolean;
  errorMessage?: string;
}

type DateWithIcalMeta = Date & {
  dateOnly?: boolean;
  tz?: string;
};

interface QueuedAudit {
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

interface QueuedAlert {
  type: 'CONFLICT_ALERT' | 'FALLBACK_ALERT';
  context: BookingNotificationContext;
}

function formatLocalCalendarDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatUtcCalendarDate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeIcalDateToIso(
  rawDate: DateWithIcalMeta,
  defaultTimezone: string,
): string {
  if (rawDate.dateOnly === true) {
    return formatLocalCalendarDate(rawDate);
  }

  if (rawDate.tz) {
    if (rawDate.tz === 'Etc/UTC' || rawDate.tz === 'UTC') {
      return formatUtcCalendarDate(rawDate);
    }
    try {
      return getTodayInTimezone(rawDate.tz, rawDate).date;
    } catch {
      return getTodayInTimezone(defaultTimezone, rawDate).date;
    }
  }

  return formatLocalCalendarDate(rawDate);
}

function extractParameterText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (
    value &&
    typeof value === 'object' &&
    'val' in value &&
    typeof (value as { val: unknown }).val === 'string'
  ) {
    return (value as { val: string }).val;
  }
  return '';
}

@Injectable()
export class IcalSyncService {
  private readonly logger = new Logger(IcalSyncService.name);
  private isRunning = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AvailabilityService)
    private readonly availability: AvailabilityService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
  ) {}

  parseIcsFeed(
    icsText: string,
    timezone: string,
    now: Date = new Date(),
  ): ParsedIcsEvent[] {
    if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
      throw new BadRequestException(
        'Invalid iCalendar feed: missing VCALENDAR block',
      );
    }

    const parsed = ical.sync.parseICS(icsText);
    const todayIso = getTodayInTimezone(timezone, now).date;
    const yesterdayIso = addDays(todayIso, -1);
    const eventsByUid = new Map<string, ParsedIcsEvent>();

    for (const component of Object.values(parsed)) {
      if (!component || component.type !== 'VEVENT') {
        continue;
      }

      const vevent = component as VEvent;
      if (
        typeof vevent.status === 'string' &&
        vevent.status.toUpperCase() === 'CANCELLED'
      ) {
        continue;
      }

      const rawSummary = extractParameterText(vevent.summary).trim();
      const summary = (rawSummary || 'OTA Reservation').slice(0, 240);
      const rawUid = extractParameterText(vevent.uid).trim();

      const instances: Array<{
        start: DateWithIcalMeta;
        end?: DateWithIcalMeta;
        suffix?: string;
      }> = [];

      if (vevent.rrule) {
        try {
          const expanded = ical.expandRecurringEvent(vevent, {
            from: toUtcCalendarDate(yesterdayIso),
            to: toUtcCalendarDate(addDays(todayIso, RECURRENCE_LOOKAHEAD_DAYS)),
            expandOngoing: true,
          });
          for (const inst of expanded) {
            instances.push({
              start: inst.start as DateWithIcalMeta,
              end: inst.end as DateWithIcalMeta | undefined,
              suffix: `#${normalizeIcalDateToIso(inst.start as DateWithIcalMeta, timezone)}`,
            });
          }
        } catch {
          if (vevent.start instanceof Date) {
            instances.push({
              start: vevent.start as DateWithIcalMeta,
              end: vevent.end as DateWithIcalMeta | undefined,
            });
          }
        }
      } else if (vevent.start instanceof Date) {
        instances.push({
          start: vevent.start as DateWithIcalMeta,
          end: vevent.end as DateWithIcalMeta | undefined,
        });
      }

      for (const inst of instances) {
        if (!(inst.start instanceof Date) || Number.isNaN(inst.start.getTime())) {
          continue;
        }

        const startDate = normalizeIcalDateToIso(inst.start, timezone);
        let endDate: string;
        if (inst.end instanceof Date && !Number.isNaN(inst.end.getTime())) {
          const parsedEnd = normalizeIcalDateToIso(inst.end, timezone);
          endDate = parsedEnd <= startDate ? addDays(startDate, 1) : parsedEnd;
        } else {
          endDate = addDays(startDate, 1);
        }

        if (endDate < yesterdayIso) {
          continue;
        }

        const externalUid = rawUid
          ? `${rawUid}${inst.suffix ?? ''}`.slice(0, 240)
          : `auto-${createHash('sha256')
              .update(`${startDate}|${endDate}|${summary}`)
              .digest('hex')
              .slice(0, 24)}`;

        eventsByUid.set(externalUid, {
          externalUid,
          startDate,
          endDate,
          summary,
        });
      }
    }

    return Array.from(eventsByUid.values());
  }

  @Cron('* * * * *')
  async syncAllDueFeeds(now: Date = new Date()): Promise<{
    skipped: boolean;
    feedsChecked: number;
    feedsSynced: number;
    results: IcalFeedSyncResult[];
  }> {
    if (this.isRunning) {
      return {
        skipped: true,
        feedsChecked: 0,
        feedsSynced: 0,
        results: [],
      };
    }

    this.isRunning = true;
    try {
      const setting = await this.prisma.siteSetting.findUnique({
        where: { id: 'default' },
      });
      if (!setting) {
        this.logger.warn('Skipping scheduled iCal sync: SiteSetting not initialized');
        return {
          skipped: false,
          feedsChecked: 0,
          feedsSynced: 0,
          results: [],
        };
      }

      const intervalMs = Math.max(1, setting.icalPollIntervalMinutes) * 60_000;
      const activeFeeds = await this.prisma.icalImportFeed.findMany({
        where: {
          isActive: true,
          roomUnit: { isActive: true },
        },
        include: {
          roomUnit: {
            include: { category: true },
          },
        },
      });

      const dueFeeds = activeFeeds.filter((feed) => {
        if (!feed.lastSyncedAt) {
          return true;
        }
        return now.getTime() - new Date(feed.lastSyncedAt).getTime() >= intervalMs;
      });

      const results: IcalFeedSyncResult[] = [];
      for (const feed of dueFeeds) {
        try {
          const result = await this.syncFeed(feed.id, 'CRON', { now });
          results.push(result);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Unexpected error syncing feed ${feed.id}: ${message}`,
          );
        }
      }

      return {
        skipped: false,
        feedsChecked: activeFeeds.length,
        feedsSynced: results.length,
        results,
      };
    } finally {
      this.isRunning = false;
    }
  }

  async syncFeed(
    feedId: string,
    trigger: IcalSyncTrigger = 'MANUAL',
    options?: { now?: Date; unpauseOnSuccess?: boolean },
  ): Promise<IcalFeedSyncResult> {
    const now = options?.now ?? new Date();
    const startedMs = Date.now();

    const feed = await this.prisma.icalImportFeed.findUnique({
      where: { id: feedId },
      include: {
        roomUnit: {
          include: { category: true },
        },
      },
    });
    if (!feed) {
      throw new NotFoundException('iCal import feed not found');
    }

    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const unitCode = feed.roomUnit?.unitCode ?? feed.roomUnitId;
    const categoryId = feed.roomUnit?.categoryId ?? '';
    const todayIso = getTodayInTimezone(setting.timezone, now).date;
    const yesterdayIso = addDays(todayIso, -1);

    try {
      const response = await SsrfValidator.safeFetch(feed.feedUrl, {
        headers: {
          Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.8',
        },
        timeoutMs: 10_000,
        maxRedirects: 3,
      });

      if (!response.ok) {
        throw new Error(
          `External iCal feed returned HTTP ${response.status} ${response.statusText}`.trim(),
        );
      }

      const rawBody = await response.text();
      if (rawBody.length > MAX_ICS_BYTES) {
        throw new Error('External iCal feed exceeded 5MB payload limit');
      }

      const events = this.parseIcsFeed(rawBody, setting.timezone, now);

      const txOutcome = await this.prisma.$transaction(async (tx) => {
        if (categoryId && typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "RoomUnit"
            WHERE "categoryId" = ${categoryId}
              AND "isActive" = true
            ORDER BY id
            FOR UPDATE
          `;
        }

        const existingBlocks = await tx.roomBlock.findMany({
          where: { icalFeedId: feed.id },
          include: {
            promotedBooking: {
              select: {
                id: true,
                bookingRef: true,
                status: true,
                checkInDate: true,
                checkOutDate: true,
              },
            },
          },
        });

        const incomingByUid = new Map(
          events.map((ev) => [ev.externalUid, ev]),
        );
        const existingByUid = new Map<string, (typeof existingBlocks)[number]>();
        for (const blk of existingBlocks) {
          if (blk.externalUid) {
            existingByUid.set(blk.externalUid, blk);
          }
        }

        const queuedAudits: QueuedAudit[] = [];
        const queuedAlerts: QueuedAlert[] = [];
        let blocksCreated = 0;
        let blocksUpdated = 0;
        let blocksRemoved = 0;
        let reassignedCount = 0;
        let conflictCount = 0;

        // 1. Delete disappeared blocks (OTA cancellations) — preserve historical stays ending before yesterday
        for (const existing of existingBlocks) {
          if (existing.externalUid && incomingByUid.has(existing.externalUid)) {
            continue;
          }

          if (toIsoDateString(existing.endDate) < yesterdayIso) {
            continue;
          }

          await tx.roomBlock.delete({ where: { id: existing.id } });
          blocksRemoved += 1;

          const promoted = existing.promotedBooking;
          if (
            promoted &&
            ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(promoted.status)
          ) {
            await tx.booking.update({
              where: { id: promoted.id },
              data: { hasSyncConflict: true },
            });
            conflictCount += 1;

            const startIso = toIsoDateString(promoted.checkInDate);
            const endIso = toIsoDateString(promoted.checkOutDate);
            queuedAudits.push({
              action: 'ICAL_PROMOTED_BLOCK_REMOVED',
              entityType: 'Booking',
              entityId: promoted.id,
              after: {
                icalFeedId: feed.id,
                channelName: feed.channelName,
                removedExternalUid: existing.externalUid,
              },
            });
            queuedAlerts.push({
              type: 'CONFLICT_ALERT',
              context: {
                bookingRef: promoted.bookingRef,
                unitCode,
                channelName: feed.channelName,
                checkInDate: startIso,
                checkOutDate: endIso,
                nights: Math.max(1, diffNights(startIso, endIso)),
                alertDetails: `OTA event ${existing.externalUid ?? existing.id} disappeared from ${feed.label} (${feed.channelName}); promoted booking requires staff review.`,
              },
            });
          }
        }

        // 2. Create or update incoming blocks and track intervals needing overlap checks
        const blocksToCheckConflict: Array<{
          blockId: string;
          externalUid: string;
          startDate: string;
          endDate: string;
        }> = [];

        for (const ev of events) {
          const existing = existingByUid.get(ev.externalUid);
          if (!existing) {
            const created = await tx.roomBlock.create({
              data: {
                roomUnitId: feed.roomUnitId,
                source: 'ICAL_IMPORT',
                icalFeedId: feed.id,
                externalUid: ev.externalUid,
                channelName: feed.channelName,
                summary: ev.summary,
                startDate: toUtcCalendarDate(ev.startDate),
                endDate: toUtcCalendarDate(ev.endDate),
              },
            });
            blocksCreated += 1;
            blocksToCheckConflict.push({
              blockId: created.id,
              externalUid: ev.externalUid,
              startDate: ev.startDate,
              endDate: ev.endDate,
            });
            continue;
          }

          const oldStart = toIsoDateString(existing.startDate);
          const oldEnd = toIsoDateString(existing.endDate);
          const datesChanged = oldStart !== ev.startDate || oldEnd !== ev.endDate;
          const summaryChanged = existing.summary !== ev.summary;

          if (!datesChanged && !summaryChanged) {
            continue;
          }

          await tx.roomBlock.update({
            where: { id: existing.id },
            data: {
              summary: ev.summary,
              startDate: toUtcCalendarDate(ev.startDate),
              endDate: toUtcCalendarDate(ev.endDate),
            },
          });
          blocksUpdated += 1;

          const promoted = existing.promotedBooking;
          if (
            datesChanged &&
            promoted &&
            ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(promoted.status)
          ) {
            await tx.booking.update({
              where: { id: promoted.id },
              data: { hasSyncConflict: true },
            });
            conflictCount += 1;
            queuedAudits.push({
              action: 'ICAL_PROMOTED_BLOCK_MODIFIED',
              entityType: 'Booking',
              entityId: promoted.id,
              before: { startDate: oldStart, endDate: oldEnd },
              after: { startDate: ev.startDate, endDate: ev.endDate },
            });
            queuedAlerts.push({
              type: 'CONFLICT_ALERT',
              context: {
                bookingRef: promoted.bookingRef,
                unitCode,
                channelName: feed.channelName,
                checkInDate: ev.startDate,
                checkOutDate: ev.endDate,
                nights: Math.max(1, diffNights(ev.startDate, ev.endDate)),
                alertDetails: `OTA dates changed on ${feed.label} from ${oldStart}..${oldEnd} to ${ev.startDate}..${ev.endDate} for promoted booking ${promoted.bookingRef}.`,
              },
            });
          } else if (datesChanged) {
            blocksToCheckConflict.push({
              blockId: existing.id,
              externalUid: ev.externalUid,
              startDate: ev.startDate,
              endDate: ev.endDate,
            });
          }
        }

        // 3. Inbound conflict resolution (never silently cancel guests)
        for (const item of blocksToCheckConflict) {
          const evStartUtc = toUtcCalendarDate(item.startDate);
          const evEndUtc = toUtcCalendarDate(item.endDate);

          const overlappingAllocs = await tx.bookingRoomAllocation.findMany({
            where: {
              roomUnitId: feed.roomUnitId,
              booking: {
                checkInDate: { lt: evEndUtc },
                checkOutDate: { gt: evStartUtc },
                OR: [
                  { status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
                  { status: 'PENDING', holdExpiresAt: { gt: now } },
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
                  allocations: {
                    select: {
                      id: true,
                      roomUnitId: true,
                    },
                  },
                },
              },
            },
          });

          for (const alloc of overlappingAllocs) {
            const booking = alloc.booking;
            if (!booking || booking.linkedRoomBlockId === item.blockId) {
              continue;
            }

            const bStart = toIsoDateString(booking.checkInDate);
            const bEnd = toIsoDateString(booking.checkOutDate);
            if (!rangesOverlap(bStart, bEnd, item.startDate, item.endDate)) {
              continue;
            }

            const isUnexpiredPending =
              booking.status === 'PENDING' &&
              booking.holdExpiresAt !== null &&
              booking.holdExpiresAt !== undefined &&
              new Date(booking.holdExpiresAt).getTime() > now.getTime();
            const isActiveBooking =
              booking.status === 'CONFIRMED' ||
              booking.status === 'CHECKED_IN' ||
              isUnexpiredPending;

            if (!isActiveBooking) {
              continue;
            }

            if (booking.status === 'CONFIRMED' || isUnexpiredPending) {
              const otherAssignedUnitIds = new Set(
                (booking.allocations ?? [])
                  .filter((a) => a.id !== alloc.id)
                  .map((a) => a.roomUnitId),
              );

              const freeSiblings = await this.availability.findContinuouslyFreeUnits(
                alloc.roomCategoryId,
                bStart,
                bEnd,
                {
                  tx,
                  now,
                  excludeBookingId: booking.id,
                },
              );

              const replacement = freeSiblings.find(
                (unit) =>
                  unit.id !== feed.roomUnitId &&
                  !otherAssignedUnitIds.has(unit.id),
              );

              if (replacement) {
                await tx.bookingRoomAllocation.update({
                  where: { id: alloc.id },
                  data: { roomUnitId: replacement.id },
                });
                reassignedCount += 1;
                queuedAudits.push({
                  action: 'ICAL_CONFLICT_REASSIGNED',
                  entityType: 'Booking',
                  entityId: booking.id,
                  before: {
                    roomUnitId: feed.roomUnitId,
                    unitCode,
                  },
                  after: {
                    roomUnitId: replacement.id,
                    unitCode: replacement.unitCode,
                    icalFeedId: feed.id,
                    channelName: feed.channelName,
                    externalUid: item.externalUid,
                  },
                });
                continue;
              }
            }

            // No free sibling unit exists (or guest already CHECKED_IN): keep both & flag conflict
            await tx.booking.update({
              where: { id: booking.id },
              data: { hasSyncConflict: true },
            });
            conflictCount += 1;

            queuedAudits.push({
              action: 'ICAL_CONFLICT_DETECTED',
              entityType: 'Booking',
              entityId: booking.id,
              after: {
                roomUnitId: feed.roomUnitId,
                unitCode,
                icalFeedId: feed.id,
                channelName: feed.channelName,
                externalUid: item.externalUid,
                otaDates: `${item.startDate}..${item.endDate}`,
              },
            });
            queuedAlerts.push({
              type: 'CONFLICT_ALERT',
              context: {
                bookingRef: booking.bookingRef,
                unitCode,
                channelName: feed.channelName,
                checkInDate: bStart,
                checkOutDate: bEnd,
                nights: Math.max(1, diffNights(bStart, bEnd)),
                alertDetails: `Imported ${feed.channelName} block (${item.startDate} to ${item.endDate}, UID ${item.externalUid}) overlaps local booking ${booking.bookingRef} with no free sibling unit available.`,
              },
            });
          }
        }

        return {
          blocksCreated,
          blocksUpdated,
          blocksRemoved,
          reassignedCount,
          conflictCount,
          queuedAudits,
          queuedAlerts,
        };
      });

      await this.prisma.icalImportFeed.update({
        where: { id: feed.id },
        data: {
          lastSyncedAt: now,
          lastSyncStatus: 'OK',
          lastErrorMessage: null,
          consecutiveFailures: 0,
        },
      });

      let unitUnpaused = false;
      if (options?.unpauseOnSuccess && feed.roomUnit?.directBookingPaused) {
        await this.prisma.roomUnit.update({
          where: { id: feed.roomUnitId },
          data: { directBookingPaused: false },
        });
        unitUnpaused = true;
        await this.auditLog.record({
          action: 'ROOM_UNIT_DIRECT_BOOKING_RESUMED',
          entityType: 'RoomUnit',
          entityId: feed.roomUnitId,
          before: { directBookingPaused: true },
          after: { directBookingPaused: false, icalFeedId: feed.id },
        });
      }

      const durationMs = Math.max(0, Date.now() - startedMs);
      await this.prisma.icalSyncLog.create({
        data: {
          icalFeedId: feed.id,
          roomUnitId: feed.roomUnitId,
          trigger,
          status: 'SUCCESS',
          eventsFound: events.length,
          blocksCreated: txOutcome.blocksCreated,
          blocksUpdated: txOutcome.blocksUpdated,
          blocksRemoved: txOutcome.blocksRemoved,
          durationMs,
          errorMessage: null,
        },
      });

      for (const audit of txOutcome.queuedAudits) {
        await this.auditLog.record(audit);
      }
      for (const alert of txOutcome.queuedAlerts) {
        await this.safeSendEmail(alert.type, alert.context);
      }

      return {
        feedId: feed.id,
        roomUnitId: feed.roomUnitId,
        unitCode,
        channelName: feed.channelName,
        status: 'SUCCESS',
        eventsFound: events.length,
        blocksCreated: txOutcome.blocksCreated,
        blocksUpdated: txOutcome.blocksUpdated,
        blocksRemoved: txOutcome.blocksRemoved,
        reassignedCount: txOutcome.reassignedCount,
        conflictCount: txOutcome.conflictCount,
        unitPaused: unitUnpaused
          ? false
          : Boolean(feed.roomUnit?.directBookingPaused),
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const nextFailures = (feed.consecutiveFailures ?? 0) + 1;
      const durationMs = Math.max(0, Date.now() - startedMs);

      await this.prisma.icalImportFeed.update({
        where: { id: feed.id },
        data: {
          lastSyncedAt: now,
          lastSyncStatus: 'ERROR',
          lastErrorMessage: errorMessage,
          consecutiveFailures: nextFailures,
        },
      });

      await this.prisma.icalSyncLog.create({
        data: {
          icalFeedId: feed.id,
          roomUnitId: feed.roomUnitId,
          trigger,
          status: 'ERROR',
          eventsFound: 0,
          blocksCreated: 0,
          blocksUpdated: 0,
          blocksRemoved: 0,
          durationMs,
          errorMessage,
        },
      });

      let unitPaused = Boolean(feed.roomUnit?.directBookingPaused);
      const reachedThreshold =
        nextFailures >= setting.otaFallbackFailureThreshold &&
        (nextFailures === setting.otaFallbackFailureThreshold ||
          (setting.otaFallbackEnabled && !unitPaused));

      if (reachedThreshold) {
        if (setting.otaFallbackEnabled) {
          await this.prisma.roomUnit.update({
            where: { id: feed.roomUnitId },
            data: { directBookingPaused: true },
          });
          unitPaused = true;
          await this.auditLog.record({
            action: 'ROOM_UNIT_DIRECT_BOOKING_PAUSED',
            entityType: 'RoomUnit',
            entityId: feed.roomUnitId,
            before: { directBookingPaused: false },
            after: {
              directBookingPaused: true,
              icalFeedId: feed.id,
              consecutiveFailures: nextFailures,
            },
          });
        }

        await this.prisma.channelConnectionLog.create({
          data: {
            credentialId: null,
            action: 'FALLBACK_TRIGGERED',
            status: 'FAILURE',
            message: `Feed "${feed.label}" (${feed.channelName}) on unit ${unitCode} reached ${nextFailures} consecutive failures: ${errorMessage}`,
          },
        });

        await this.safeSendEmail('FALLBACK_ALERT', {
          bookingRef: `ICAL-${unitCode}`,
          unitCode,
          channelName: feed.channelName,
          checkInDate: todayIso,
          checkOutDate: todayIso,
          nights: 0,
          alertDetails: `Sync failed ${nextFailures} times (threshold: ${setting.otaFallbackFailureThreshold}). Error: ${errorMessage}`,
        });
      }

      return {
        feedId: feed.id,
        roomUnitId: feed.roomUnitId,
        unitCode,
        channelName: feed.channelName,
        status: 'ERROR',
        eventsFound: 0,
        blocksCreated: 0,
        blocksUpdated: 0,
        blocksRemoved: 0,
        reassignedCount: 0,
        conflictCount: 0,
        unitPaused,
        errorMessage,
      };
    }
  }

  async triggerManualSync(
    input?: unknown,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ): Promise<{ syncedCount: number; results: IcalFeedSyncResult[] }> {
    const parsed = parseOrThrow(ManualSyncBodySchema, input ?? {});
    const now = options?.now ?? new Date();
    const unpauseOnSuccess = parsed?.unpauseOnSuccess ?? false;

    const results: IcalFeedSyncResult[] = [];
    if (parsed?.feedId) {
      results.push(
        await this.syncFeed(parsed.feedId, 'MANUAL', {
          now,
          unpauseOnSuccess,
        }),
      );
    } else {
      const feeds = await this.prisma.icalImportFeed.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      for (const feed of feeds) {
        results.push(
          await this.syncFeed(feed.id, 'MANUAL', {
            now,
            unpauseOnSuccess,
          }),
        );
      }
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_MANUAL_SYNC_TRIGGERED',
      entityType: 'IcalImportFeed',
      entityId: parsed?.feedId ?? 'all',
      after: {
        syncedCount: results.length,
        statuses: results.map((r) => ({ feedId: r.feedId, status: r.status })),
      },
      ipAddress,
    });

    return {
      syncedCount: results.length,
      results,
    };
  }

  async listFeeds() {
    const units = await this.prisma.roomUnit.findMany({
      orderBy: [{ category: { sortOrder: 'asc' } }, { unitCode: 'asc' }],
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        exportFeeds: {
          orderBy: { createdAt: 'asc' },
          include: {
            excludeImportFeed: {
              select: { id: true, label: true, channelName: true },
            },
          },
        },
        importFeeds: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    let totalImportFeeds = 0;
    let failingFeeds = 0;
    let pausedUnits = 0;

    for (const unit of units) {
      if (unit.directBookingPaused) {
        pausedUnits += 1;
      }
      for (const feed of unit.importFeeds) {
        totalImportFeeds += 1;
        if (feed.lastSyncStatus === 'ERROR' || feed.consecutiveFailures > 0) {
          failingFeeds += 1;
        }
      }
    }

    return {
      items: units,
      summary: {
        totalUnits: units.length,
        pausedUnits,
        totalImportFeeds,
        failingFeeds,
      },
    };
  }

  async createExportFeed(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(CreateExportFeedSchema, input);
    const unit = await this.prisma.roomUnit.findUnique({
      where: { id: parsed.roomUnitId },
      select: { id: true },
    });
    if (!unit) {
      throw new NotFoundException('Room unit not found');
    }

    if (parsed.excludeImportFeedId) {
      const importFeed = await this.prisma.icalImportFeed.findUnique({
        where: { id: parsed.excludeImportFeedId },
        select: { id: true, roomUnitId: true },
      });
      if (!importFeed) {
        throw new NotFoundException('Referenced import feed not found');
      }
      if (importFeed.roomUnitId !== parsed.roomUnitId) {
        throw new BadRequestException(
          'excludeImportFeedId must belong to the same room unit',
        );
      }
    }

    const exportToken = randomBytes(32).toString('hex');
    const created = await this.prisma.icalExportFeed.create({
      data: {
        roomUnitId: parsed.roomUnitId,
        channelLabel: parsed.channelLabel,
        exportToken,
        excludeImportFeedId: parsed.excludeImportFeedId ?? null,
        includeOtherOtaBlocks: parsed.includeOtherOtaBlocks,
        isActive: parsed.isActive,
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_EXPORT_FEED_CREATED',
      entityType: 'IcalExportFeed',
      entityId: created.id,
      after: {
        id: created.id,
        roomUnitId: created.roomUnitId,
        channelLabel: created.channelLabel,
        excludeImportFeedId: created.excludeImportFeedId,
        includeOtherOtaBlocks: created.includeOtherOtaBlocks,
      },
      ipAddress,
    });

    return { feed: created };
  }

  async rotateExportFeed(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.icalExportFeed.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('iCal export feed not found');
    }

    const exportToken = randomBytes(32).toString('hex');
    const updated = await this.prisma.icalExportFeed.update({
      where: { id },
      data: { exportToken },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_EXPORT_FEED_ROTATED',
      entityType: 'IcalExportFeed',
      entityId: id,
      ipAddress,
    });

    return { feed: updated };
  }

  async deleteExportFeed(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.icalExportFeed.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('iCal export feed not found');
    }

    await this.prisma.icalExportFeed.delete({ where: { id } });

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_EXPORT_FEED_DELETED',
      entityType: 'IcalExportFeed',
      entityId: id,
      before: {
        id: existing.id,
        roomUnitId: existing.roomUnitId,
        channelLabel: existing.channelLabel,
      },
      ipAddress,
    });
  }

  async createImportFeed(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(CreateImportFeedSchema, input);
    await SsrfValidator.assertSafeUrl(parsed.feedUrl);

    const unit = await this.prisma.roomUnit.findUnique({
      where: { id: parsed.roomUnitId },
      select: { id: true },
    });
    if (!unit) {
      throw new NotFoundException('Room unit not found');
    }

    const created = await this.prisma.icalImportFeed.create({
      data: {
        roomUnitId: parsed.roomUnitId,
        channelName: parsed.channelName as IcalChannel,
        label: parsed.label,
        feedUrl: parsed.feedUrl,
        isActive: parsed.isActive,
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_IMPORT_FEED_CREATED',
      entityType: 'IcalImportFeed',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    return { feed: created };
  }

  async updateImportFeed(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(UpdateImportFeedSchema, input);
    const existing = await this.prisma.icalImportFeed.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('iCal import feed not found');
    }

    if (parsed.feedUrl !== undefined) {
      await SsrfValidator.assertSafeUrl(parsed.feedUrl);
    }

    const updated = await this.prisma.icalImportFeed.update({
      where: { id },
      data: {
        ...(parsed.channelName !== undefined
          ? { channelName: parsed.channelName as IcalChannel }
          : {}),
        ...(parsed.label !== undefined ? { label: parsed.label } : {}),
        ...(parsed.feedUrl !== undefined ? { feedUrl: parsed.feedUrl } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_IMPORT_FEED_UPDATED',
      entityType: 'IcalImportFeed',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    return { feed: updated };
  }

  async deleteImportFeed(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.icalImportFeed.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('iCal import feed not found');
    }

    try {
      await this.prisma.icalImportFeed.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException('Cannot delete referenced iCal import feed');
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ICAL_IMPORT_FEED_DELETED',
      entityType: 'IcalImportFeed',
      entityId: id,
      before: existing,
      ipAddress,
    });
  }

  async listSyncLogs(query: unknown) {
    const parsed = parseOrThrow(SyncLogsQuerySchema, query ?? {});
    const { feedId, roomUnitId, status, page, limit } = parsed;

    const where: Prisma.IcalSyncLogWhereInput = {
      ...(feedId ? { icalFeedId: feedId } : {}),
      ...(roomUnitId ? { roomUnitId } : {}),
      ...(status ? { status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.icalSyncLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          icalFeed: {
            select: { id: true, label: true, channelName: true },
          },
          roomUnit: {
            select: { id: true, unitCode: true, displayName: true },
          },
        },
      }),
      this.prisma.icalSyncLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  private async safeSendEmail(
    type: 'CONFLICT_ALERT' | 'FALLBACK_ALERT',
    context: BookingNotificationContext,
  ): Promise<void> {
    try {
      await this.notifications.sendBookingEmail(type, context);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed sending ${type} email: ${message}`);
    }
  }
}
