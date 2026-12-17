import dns from 'node:dns';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { AvailabilityService } from '../availability/availability.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { IcalExportService } from './ical.export.service';
import { IcalSyncService } from './ical.sync.service';

function mockPublicDns() {
  return vi.spyOn(dns.promises, 'lookup').mockResolvedValue([
    { address: '93.184.216.34', family: 4 },
  ] as unknown as Awaited<ReturnType<typeof dns.promises.lookup>>);
}

describe('IcalExportService & IcalSyncService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('IcalExportService (Hub-Mode Export)', () => {
    let prisma: {
      icalExportFeed: {
        findMany: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      siteSetting: { findUnique: ReturnType<typeof vi.fn> };
      bookingRoomAllocation: { findMany: ReturnType<typeof vi.fn> };
      roomBlock: { findMany: ReturnType<typeof vi.fn> };
    };
    let exportService: IcalExportService;

    beforeEach(() => {
      prisma = {
        icalExportFeed: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'export-channel-a',
              roomUnitId: 'unit-1',
              channelLabel: 'Booking.com',
              exportToken: 'token-channel-a-secret-123456',
              excludeImportFeedId: 'import-feed-a',
              includeOtherOtaBlocks: true,
              isActive: true,
              roomUnit: {
                id: 'unit-1',
                unitCode: 'DLX-01',
                displayName: 'Deluxe #1',
                isActive: true,
              },
            },
          ]),
          update: vi.fn().mockResolvedValue({}),
        },
        siteSetting: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'default',
            propertyName: 'The Grand Hanthana',
            timezone: 'Asia/Colombo',
            includePendingInIcalExport: true,
          }),
        },
        bookingRoomAllocation: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'alloc-1',
              roomUnitId: 'unit-1',
              booking: {
                id: 'bk-confirmed',
                bookingRef: 'GH-2026-CONF',
                status: 'CONFIRMED',
                checkInDate: new Date('2026-12-20T00:00:00.000Z'),
                checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
                holdExpiresAt: null,
                linkedRoomBlock: null,
              },
            },
            {
              id: 'alloc-pending-active',
              roomUnitId: 'unit-1',
              booking: {
                id: 'bk-pending-ok',
                bookingRef: 'GH-2026-PND1',
                status: 'PENDING',
                checkInDate: new Date('2026-12-24T00:00:00.000Z'),
                checkOutDate: new Date('2026-12-25T00:00:00.000Z'),
                holdExpiresAt: new Date('2026-12-18T12:00:00.000Z'),
                linkedRoomBlock: null,
              },
            },
            {
              id: 'alloc-pending-expired',
              roomUnitId: 'unit-1',
              booking: {
                id: 'bk-pending-exp',
                bookingRef: 'GH-2026-PEXP',
                status: 'PENDING',
                checkInDate: new Date('2026-12-26T00:00:00.000Z'),
                checkOutDate: new Date('2026-12-27T00:00:00.000Z'),
                holdExpiresAt: new Date('2026-12-16T12:00:00.000Z'),
                linkedRoomBlock: null,
              },
            },
          ]),
        },
        roomBlock: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'blk-manual',
              roomUnitId: 'unit-1',
              source: 'MANUAL_ADMIN',
              icalFeedId: null,
              startDate: new Date('2026-12-28T00:00:00.000Z'),
              endDate: new Date('2026-12-29T00:00:00.000Z'),
              promotedBooking: null,
            },
            {
              id: 'blk-channel-a-echo',
              roomUnitId: 'unit-1',
              source: 'ICAL_IMPORT',
              icalFeedId: 'import-feed-a',
              startDate: new Date('2027-01-02T00:00:00.000Z'),
              endDate: new Date('2027-01-04T00:00:00.000Z'),
              promotedBooking: null,
            },
            {
              id: 'blk-channel-b',
              roomUnitId: 'unit-1',
              source: 'ICAL_IMPORT',
              icalFeedId: 'import-feed-b',
              startDate: new Date('2027-01-06T00:00:00.000Z'),
              endDate: new Date('2027-01-08T00:00:00.000Z'),
              promotedBooking: null,
            },
          ]),
        },
      };

      exportService = new IcalExportService(prisma as unknown as PrismaService);
    });

    it('exports local CONFIRMED, MANUAL_ADMIN, Channel B ICAL_IMPORT, and unexpired PENDING when enabled, while excluding Channel A echo loop', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      const result = await exportService.exportFeedIcs(
        'unit-1',
        'token-channel-a-secret-123456',
        { now },
      );

      expect(result.ics).toContain('BEGIN:VCALENDAR');
      expect(result.ics).toContain('END:VCALENDAR');
      expect(result.ics).toContain('SUMMARY:Reserved - The Grand Hanthana');
      expect(result.ics).toContain('DTSTART;VALUE=DATE:20261220');
      expect(result.ics).toContain('DTEND;VALUE=DATE:20261222');
      // Unexpired PENDING included
      expect(result.ics).toContain('DTSTART;VALUE=DATE:20261224');
      // Expired PENDING excluded
      expect(result.ics).not.toContain('20261226');
      // MANUAL_ADMIN included
      expect(result.ics).toContain('DTSTART;VALUE=DATE:20261228');
      // Channel B included
      expect(result.ics).toContain('DTSTART;VALUE=DATE:20270106');
      expect(result.ics).toContain('DTEND;VALUE=DATE:20270108');
      // Channel A own import strictly excluded (zero echo loops)
      expect(result.ics).not.toContain('20270102');
      expect(prisma.icalExportFeed.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'export-channel-a' },
          data: { lastPolledAt: now },
        }),
      );
    });

    it('omits PENDING holds when SiteSetting.includePendingInIcalExport is false', async () => {
      prisma.siteSetting.findUnique.mockResolvedValueOnce({
        id: 'default',
        propertyName: 'The Grand Hanthana',
        timezone: 'Asia/Colombo',
        includePendingInIcalExport: false,
      });

      const result = await exportService.exportFeedIcs(
        'unit-1',
        'token-channel-a-secret-123456',
        { now: new Date('2026-12-17T10:00:00.000Z') },
      );

      expect(result.ics).toContain('20261220');
      expect(result.ics).not.toContain('20261224');
    });

    it('rejects invalid export tokens using timing-safe validation', async () => {
      await expect(
        exportService.exportFeedIcs('unit-1', 'wrong-token'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('IcalSyncService (Parsing, Reconcile, Conflict Resolution & Safety Fallback)', () => {
    let tx: {
      $queryRaw: ReturnType<typeof vi.fn>;
      roomBlock: {
        findMany: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        delete: ReturnType<typeof vi.fn>;
      };
      bookingRoomAllocation: {
        findMany: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      booking: {
        update: ReturnType<typeof vi.fn>;
      };
    };
    let prisma: {
      siteSetting: { findUnique: ReturnType<typeof vi.fn> };
      roomUnit: {
        findUnique: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      icalImportFeed: {
        findUnique: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      icalSyncLog: { create: ReturnType<typeof vi.fn> };
      channelConnectionLog: { create: ReturnType<typeof vi.fn> };
      $transaction: ReturnType<typeof vi.fn>;
    };
    let availability: { findContinuouslyFreeUnits: ReturnType<typeof vi.fn> };
    let notifications: { sendBookingEmail: ReturnType<typeof vi.fn> };
    let auditLog: { record: ReturnType<typeof vi.fn> };
    let syncService: IcalSyncService;

    const baseFeed = {
      id: 'import-feed-a',
      roomUnitId: 'unit-1',
      channelName: 'BOOKING_COM',
      label: 'Booking.com Deluxe #1',
      feedUrl: 'https://admin.booking.com/hotel/cal.ics',
      isActive: true,
      lastSyncedAt: null,
      lastSyncStatus: null,
      lastErrorMessage: null,
      consecutiveFailures: 0,
      roomUnit: {
        id: 'unit-1',
        categoryId: 'cat-deluxe',
        unitCode: 'DLX-01',
        displayName: 'Deluxe #1',
        isActive: true,
        directBookingPaused: false,
      },
    };

    beforeEach(() => {
      tx = {
        $queryRaw: vi.fn().mockResolvedValue([{ id: 'unit-1' }, { id: 'unit-2' }]),
        roomBlock: {
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn().mockImplementation(({ data }) =>
            Promise.resolve({ id: 'blk-new', ...data }),
          ),
          update: vi.fn().mockImplementation(({ data }) =>
            Promise.resolve({ id: 'blk-existing', ...data }),
          ),
          delete: vi.fn().mockResolvedValue({}),
        },
        bookingRoomAllocation: {
          findMany: vi.fn().mockResolvedValue([]),
          update: vi.fn().mockResolvedValue({}),
        },
        booking: {
          update: vi.fn().mockResolvedValue({}),
        },
      };

      prisma = {
        siteSetting: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'default',
            propertyName: 'The Grand Hanthana',
            timezone: 'Asia/Colombo',
            icalPollIntervalMinutes: 10,
            otaFallbackEnabled: true,
            otaFallbackFailureThreshold: 5,
          }),
        },
        roomUnit: {
          findUnique: vi.fn().mockResolvedValue(baseFeed.roomUnit),
          update: vi.fn().mockResolvedValue({}),
        },
        icalImportFeed: {
          findUnique: vi.fn().mockResolvedValue(baseFeed),
          findMany: vi.fn().mockResolvedValue([baseFeed]),
          create: vi.fn().mockImplementation(({ data }) =>
            Promise.resolve({ id: 'import-feed-new', ...data }),
          ),
          update: vi.fn().mockResolvedValue({}),
        },
        icalSyncLog: {
          create: vi.fn().mockResolvedValue({}),
        },
        channelConnectionLog: {
          create: vi.fn().mockResolvedValue({}),
        },
        $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
          cb(tx),
        ),
      };

      availability = {
        findContinuouslyFreeUnits: vi.fn().mockResolvedValue([]),
      };
      notifications = {
        sendBookingEmail: vi.fn().mockResolvedValue({ sent: true }),
      };
      auditLog = {
        record: vi.fn().mockResolvedValue(undefined),
      };

      syncService = new IcalSyncService(
        prisma as unknown as PrismaService,
        availability as unknown as AvailabilityService,
        notifications as unknown as NotificationsService,
        auditLog as unknown as AuditLogService,
      );
    });

    it('normalizes VEVENT missing DTEND or DTEND <= DTSTART as 1-night [DTSTART, addDays(DTSTART, 1)) and drops historical events before yesterday', () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        // Missing DTEND on DATE
        'BEGIN:VEVENT',
        'UID:ev-missing-dtend-date',
        'DTSTART;VALUE=DATE:20261220',
        'SUMMARY:OTA Hold',
        'END:VEVENT',
        // Missing DTEND on DATE-TIME UTC
        'BEGIN:VEVENT',
        'UID:ev-missing-dtend-dt',
        'DTSTART:20261222T140000Z',
        'SUMMARY:OTA Timed Hold',
        'END:VEVENT',
        // Explicit TZID in distant timezone preserves local calendar date without off-by-one shift
        'BEGIN:VEVENT',
        'UID:ev-tzid-ny',
        'DTSTART;TZID=America/New_York:20261223T010000',
        'DTEND;TZID=America/New_York:20261224T110000',
        'SUMMARY:NY TZ Stay',
        'END:VEVENT',
        // DTEND <= DTSTART
        'BEGIN:VEVENT',
        'UID:ev-inverted-dtend',
        'DTSTART;VALUE=DATE:20261225',
        'DTEND;VALUE=DATE:20261224',
        'SUMMARY:Inverted End',
        'END:VEVENT',
        // Historical ending before yesterday (2026-12-15 < 2026-12-16)
        'BEGIN:VEVENT',
        'UID:ev-historical',
        'DTSTART;VALUE=DATE:20261213',
        'DTEND;VALUE=DATE:20261215',
        'SUMMARY:Old Stay',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');

      const events = syncService.parseIcsFeed(ics, 'Asia/Colombo', now);

      expect(events).toEqual([
        {
          externalUid: 'ev-missing-dtend-date',
          startDate: '2026-12-20',
          endDate: '2026-12-21',
          summary: 'OTA Hold',
        },
        {
          externalUid: 'ev-missing-dtend-dt',
          startDate: '2026-12-22',
          endDate: '2026-12-23',
          summary: 'OTA Timed Hold',
        },
        {
          externalUid: 'ev-tzid-ny',
          startDate: '2026-12-23',
          endDate: '2026-12-24',
          summary: 'NY TZ Stay',
        },
        {
          externalUid: 'ev-inverted-dtend',
          startDate: '2026-12-25',
          endDate: '2026-12-26',
          summary: 'Inverted End',
        },
      ]);
    });

    it('reconciles OTA cancellations by deleting disappeared RoomBlocks and flagging promoted Bookings for review', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR', {
            status: 200,
          }),
        ),
      );

      tx.roomBlock.findMany.mockResolvedValueOnce([
        {
          id: 'blk-cancelled-unpromoted',
          roomUnitId: 'unit-1',
          source: 'ICAL_IMPORT',
          icalFeedId: 'import-feed-a',
          externalUid: 'uid-gone-1',
          channelName: 'BOOKING_COM',
          summary: 'OTA Stay 1',
          startDate: new Date('2026-12-20T00:00:00.000Z'),
          endDate: new Date('2026-12-22T00:00:00.000Z'),
          promotedBooking: null,
        },
        {
          id: 'blk-cancelled-promoted',
          roomUnitId: 'unit-1',
          source: 'ICAL_IMPORT',
          icalFeedId: 'import-feed-a',
          externalUid: 'uid-gone-promoted',
          channelName: 'BOOKING_COM',
          summary: 'OTA Stay 2',
          startDate: new Date('2026-12-24T00:00:00.000Z'),
          endDate: new Date('2026-12-26T00:00:00.000Z'),
          promotedBooking: {
            id: 'bk-promoted-1',
            bookingRef: 'GH-2026-PROM',
            status: 'CONFIRMED',
            checkInDate: new Date('2026-12-24T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-26T00:00:00.000Z'),
          },
        },
      ]);

      const result = await syncService.syncFeed('import-feed-a', 'MANUAL', { now });

      expect(result.status).toBe('SUCCESS');
      expect(result.blocksRemoved).toBe(2);
      expect(tx.roomBlock.delete).toHaveBeenCalledTimes(2);
      expect(tx.booking.update).toHaveBeenCalledWith({
        where: { id: 'bk-promoted-1' },
        data: { hasSyncConflict: true },
      });
      expect(notifications.sendBookingEmail).toHaveBeenCalledWith(
        'CONFLICT_ALERT',
        expect.objectContaining({ bookingRef: 'GH-2026-PROM' }),
      );
    });

    it('auto-reassigns overlapping local booking to a free sibling unit inside a row-locked transaction', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            [
              'BEGIN:VCALENDAR',
              'VERSION:2.0',
              'BEGIN:VEVENT',
              'UID:ota-overlap-1',
              'DTSTART;VALUE=DATE:20261220',
              'DTEND;VALUE=DATE:20261223',
              'SUMMARY:Booking.com Reservation',
              'END:VEVENT',
              'END:VCALENDAR',
            ].join('\r\n'),
            { status: 200 },
          ),
        ),
      );

      tx.bookingRoomAllocation.findMany.mockResolvedValueOnce([
        {
          id: 'alloc-local-1',
          bookingId: 'bk-local-1',
          roomCategoryId: 'cat-deluxe',
          roomUnitId: 'unit-1',
          booking: {
            id: 'bk-local-1',
            bookingRef: 'GH-2026-LOC1',
            status: 'CONFIRMED',
            checkInDate: new Date('2026-12-21T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-24T00:00:00.000Z'),
            holdExpiresAt: null,
            linkedRoomBlockId: null,
            allocations: [{ id: 'alloc-local-1', roomUnitId: 'unit-1' }],
          },
        },
      ]);

      availability.findContinuouslyFreeUnits.mockResolvedValueOnce([
        {
          id: 'unit-2',
          categoryId: 'cat-deluxe',
          unitCode: 'DLX-02',
          displayName: 'Deluxe #2',
          floorLabel: null,
          minAdjacentGapDays: 0,
        },
      ]);

      const result = await syncService.syncFeed('import-feed-a', 'MANUAL', { now });

      expect(result.status).toBe('SUCCESS');
      expect(tx.$queryRaw).toHaveBeenCalled();
      expect(tx.bookingRoomAllocation.update).toHaveBeenCalledWith({
        where: { id: 'alloc-local-1' },
        data: { roomUnitId: 'unit-2' },
      });
      expect(tx.booking.update).not.toHaveBeenCalled();
      expect(auditLog.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ICAL_CONFLICT_REASSIGNED',
          entityId: 'bk-local-1',
        }),
      );
      expect(notifications.sendBookingEmail).not.toHaveBeenCalled();
    });

    it('keeps both local booking and OTA RoomBlock, sets hasSyncConflict=true, audits, and fires CONFLICT_ALERT when no sibling unit is free', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            [
              'BEGIN:VCALENDAR',
              'VERSION:2.0',
              'BEGIN:VEVENT',
              'UID:ota-overlap-2',
              'DTSTART;VALUE=DATE:20261220',
              'DTEND;VALUE=DATE:20261223',
              'SUMMARY:Booking.com Reservation',
              'END:VEVENT',
              'END:VCALENDAR',
            ].join('\r\n'),
            { status: 200 },
          ),
        ),
      );

      tx.bookingRoomAllocation.findMany.mockResolvedValueOnce([
        {
          id: 'alloc-local-2',
          bookingId: 'bk-local-2',
          roomCategoryId: 'cat-deluxe',
          roomUnitId: 'unit-1',
          booking: {
            id: 'bk-local-2',
            bookingRef: 'GH-2026-LOC2',
            status: 'CONFIRMED',
            checkInDate: new Date('2026-12-20T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
            holdExpiresAt: null,
            linkedRoomBlockId: null,
            allocations: [{ id: 'alloc-local-2', roomUnitId: 'unit-1' }],
          },
        },
      ]);
      availability.findContinuouslyFreeUnits.mockResolvedValueOnce([]);

      const result = await syncService.syncFeed('import-feed-a', 'MANUAL', { now });

      expect(result.status).toBe('SUCCESS');
      expect(tx.roomBlock.create).toHaveBeenCalledTimes(1);
      expect(tx.booking.update).toHaveBeenCalledWith({
        where: { id: 'bk-local-2' },
        data: { hasSyncConflict: true },
      });
      expect(auditLog.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ICAL_CONFLICT_DETECTED',
          entityId: 'bk-local-2',
        }),
      );
      expect(notifications.sendBookingEmail).toHaveBeenCalledWith(
        'CONFLICT_ALERT',
        expect.objectContaining({
          bookingRef: 'GH-2026-LOC2',
          unitCode: 'DLX-01',
          channelName: 'BOOKING_COM',
        }),
      );
    });

    it('pauses ONLY the affected RoomUnit and sends FALLBACK_ALERT when consecutiveFailures reaches otaFallbackFailureThreshold (5)', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      prisma.icalImportFeed.findUnique.mockResolvedValueOnce({
        ...baseFeed,
        consecutiveFailures: 4,
      });
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })),
      );

      const result = await syncService.syncFeed('import-feed-a', 'CRON', { now });

      expect(result.status).toBe('ERROR');
      expect(prisma.icalImportFeed.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'import-feed-a' },
          data: expect.objectContaining({
            consecutiveFailures: 5,
            lastSyncStatus: 'ERROR',
          }),
        }),
      );
      expect(prisma.roomUnit.update).toHaveBeenCalledTimes(1);
      expect(prisma.roomUnit.update).toHaveBeenCalledWith({
        where: { id: 'unit-1' },
        data: { directBookingPaused: true },
      });
      expect(prisma.channelConnectionLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'FALLBACK_TRIGGERED',
          status: 'FAILURE',
        }),
      });
      expect(notifications.sendBookingEmail).toHaveBeenCalledWith(
        'FALLBACK_ALERT',
        expect.objectContaining({
          unitCode: 'DLX-01',
          channelName: 'BOOKING_COM',
        }),
      );
    });

    it('validates feedUrl via SsrfValidator before creating an import feed', async () => {
      await expect(
        syncService.createImportFeed({
          roomUnitId: 'unit-1',
          channelName: 'BOOKING_COM',
          label: 'Local SSRF Attempt',
          feedUrl: 'http://127.0.0.1:4000/secret.ics',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.icalImportFeed.create).not.toHaveBeenCalled();
    });

    it('syncAllDueFeeds respects SiteSetting.icalPollIntervalMinutes, resets consecutiveFailures on success, and enforces isRunning mutex', async () => {
      const now = new Date('2026-12-17T10:30:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR', {
            status: 200,
          }),
        ),
      );

      prisma.icalImportFeed.findMany.mockResolvedValueOnce([
        {
          ...baseFeed,
          id: 'feed-due',
          consecutiveFailures: 3,
          lastSyncedAt: new Date('2026-12-17T10:15:00.000Z'), // 15m ago >= 10m
        },
        {
          ...baseFeed,
          id: 'feed-fresh',
          lastSyncedAt: new Date('2026-12-17T10:25:00.000Z'), // 5m ago < 10m
        },
      ]);
      prisma.icalImportFeed.findUnique.mockResolvedValueOnce({
        ...baseFeed,
        id: 'feed-due',
        consecutiveFailures: 3,
      });

      const cronResult = await syncService.syncAllDueFeeds(now);
      expect(cronResult.skipped).toBe(false);
      expect(cronResult.feedsChecked).toBe(2);
      expect(cronResult.feedsSynced).toBe(1);
      expect(prisma.icalImportFeed.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'feed-due' },
          data: expect.objectContaining({
            consecutiveFailures: 0,
            lastSyncStatus: 'OK',
          }),
        }),
      );

      // Mutex guard test
      let resolveFirst!: (val: unknown[]) => void;
      prisma.icalImportFeed.findMany.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      );
      const firstRun = syncService.syncAllDueFeeds(now);
      const secondRun = await syncService.syncAllDueFeeds(now);
      expect(secondRun).toEqual({
        skipped: true,
        feedsChecked: 0,
        feedsSynced: 0,
        results: [],
      });
      resolveFirst([]);
      await firstRun;
    });

    it('preserves historical RoomBlocks ending before yesterday when omitted from incoming feed while still deleting current/future disappeared UIDs', async () => {
      // now = 2026-12-17 Asia/Colombo -> yesterdayIso = 2026-12-16
      const now = new Date('2026-12-17T10:00:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR', {
            status: 200,
          }),
        ),
      );

      tx.roomBlock.findMany.mockResolvedValueOnce([
        {
          id: 'blk-historical',
          roomUnitId: 'unit-1',
          source: 'ICAL_IMPORT',
          icalFeedId: 'import-feed-a',
          externalUid: 'uid-historical',
          channelName: 'BOOKING_COM',
          summary: 'Past OTA Stay',
          startDate: new Date('2026-12-10T00:00:00.000Z'),
          endDate: new Date('2026-12-15T00:00:00.000Z'), // < 2026-12-16
          promotedBooking: {
            id: 'bk-hist-promoted',
            bookingRef: 'GH-2026-HIST',
            status: 'CONFIRMED',
            checkInDate: new Date('2026-12-10T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-15T00:00:00.000Z'),
          },
        },
        {
          id: 'blk-future-cancelled',
          roomUnitId: 'unit-1',
          source: 'ICAL_IMPORT',
          icalFeedId: 'import-feed-a',
          externalUid: 'uid-future-gone',
          channelName: 'BOOKING_COM',
          summary: 'Future OTA Stay',
          startDate: new Date('2026-12-20T00:00:00.000Z'),
          endDate: new Date('2026-12-22T00:00:00.000Z'), // >= 2026-12-16
          promotedBooking: null,
        },
      ]);

      const result = await syncService.syncFeed('import-feed-a', 'MANUAL', { now });

      expect(result.status).toBe('SUCCESS');
      expect(result.blocksRemoved).toBe(1);
      expect(tx.roomBlock.delete).toHaveBeenCalledTimes(1);
      expect(tx.roomBlock.delete).toHaveBeenCalledWith({
        where: { id: 'blk-future-cancelled' },
      });
      expect(tx.booking.update).not.toHaveBeenCalled();
      expect(notifications.sendBookingEmail).not.toHaveBeenCalled();
    });

    it('runs overlap conflict detection when a date-modified RoomBlock has a CANCELLED promoted booking', async () => {
      const now = new Date('2026-12-17T10:00:00.000Z');
      mockPublicDns();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            [
              'BEGIN:VCALENDAR',
              'VERSION:2.0',
              'BEGIN:VEVENT',
              'UID:uid-expanded-cancelled-promo',
              'DTSTART;VALUE=DATE:20261220',
              'DTEND;VALUE=DATE:20261225',
              'SUMMARY:Extended OTA Stay',
              'END:VEVENT',
              'END:VCALENDAR',
            ].join('\r\n'),
            { status: 200 },
          ),
        ),
      );

      tx.roomBlock.findMany.mockResolvedValueOnce([
        {
          id: 'blk-expanded',
          roomUnitId: 'unit-1',
          source: 'ICAL_IMPORT',
          icalFeedId: 'import-feed-a',
          externalUid: 'uid-expanded-cancelled-promo',
          channelName: 'BOOKING_COM',
          summary: 'Extended OTA Stay',
          startDate: new Date('2026-12-20T00:00:00.000Z'),
          endDate: new Date('2026-12-22T00:00:00.000Z'),
          promotedBooking: {
            id: 'bk-cancelled-promo',
            bookingRef: 'GH-2026-CANC',
            status: 'CANCELLED',
            checkInDate: new Date('2026-12-20T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
          },
        },
      ]);

      tx.bookingRoomAllocation.findMany.mockResolvedValueOnce([
        {
          id: 'alloc-local-overlap',
          bookingId: 'bk-local-overlap',
          roomCategoryId: 'cat-deluxe',
          roomUnitId: 'unit-1',
          booking: {
            id: 'bk-local-overlap',
            bookingRef: 'GH-2026-OVLP',
            status: 'CONFIRMED',
            checkInDate: new Date('2026-12-23T00:00:00.000Z'),
            checkOutDate: new Date('2026-12-25T00:00:00.000Z'),
            holdExpiresAt: null,
            linkedRoomBlockId: null,
            allocations: [{ id: 'alloc-local-overlap', roomUnitId: 'unit-1' }],
          },
        },
      ]);
      availability.findContinuouslyFreeUnits.mockResolvedValueOnce([]);

      const result = await syncService.syncFeed('import-feed-a', 'MANUAL', { now });

      expect(result.status).toBe('SUCCESS');
      expect(result.blocksUpdated).toBe(1);
      expect(tx.booking.update).toHaveBeenCalledWith({
        where: { id: 'bk-local-overlap' },
        data: { hasSyncConflict: true },
      });
      expect(notifications.sendBookingEmail).toHaveBeenCalledWith(
        'CONFLICT_ALERT',
        expect.objectContaining({ bookingRef: 'GH-2026-OVLP' }),
      );
    });
  });
});
