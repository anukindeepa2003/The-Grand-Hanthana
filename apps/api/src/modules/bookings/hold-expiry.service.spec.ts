import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { HoldExpiryService } from './hold-expiry.service';

describe('HoldExpiryService', () => {
  let tx: {
    booking: { updateMany: ReturnType<typeof vi.fn> };
    promoCode: { updateMany: ReturnType<typeof vi.fn> };
  };
  let prisma: {
    booking: { findMany: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let auditLogService: { record: ReturnType<typeof vi.fn> };
  let notificationsService: { sendBookingEmail: ReturnType<typeof vi.fn> };
  let service: HoldExpiryService;

  beforeEach(() => {
    tx = {
      booking: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      promoCode: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prisma = {
      booking: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    };
    auditLogService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    notificationsService = {
      sendBookingEmail: vi.fn().mockResolvedValue({ sent: true }),
    };

    service = new HoldExpiryService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
      notificationsService as unknown as NotificationsService,
    );
  });

  it('transitions overdue PENDING holds to EXPIRED, decrements PromoCode.usedCount, audits, and emails guest', async () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'booking-overdue',
        bookingRef: 'GH-2026-EXP1',
        status: 'PENDING',
        holdExpiresAt: new Date('2026-12-16T11:30:00.000Z'),
        checkInDate: new Date('2026-12-20T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
        nights: 2,
        displayCurrency: 'USD',
        totalAmount: '260.00',
        manualPriceOverrideAmount: null,
        promoCodeId: 'promo-1',
        guest: {
          fullName: 'Elena Vance',
          email: 'elena@example.com',
          whatsappNumber: '+447700900123',
        },
        mealPlan: { name: 'Bed & Breakfast' },
        allocations: [
          {
            roomCategory: { name: 'Grand Deluxe Family Suite' },
            roomUnit: { displayName: 'Suite #1' },
          },
        ],
      },
    ]);

    const result = await service.handleExpiredHolds(now);

    expect(result).toEqual({ skipped: false, expiredCount: 1 });
    expect(prisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'PENDING',
          holdExpiresAt: { lte: now },
        },
      }),
    );
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'booking-overdue',
        status: 'PENDING',
        holdExpiresAt: { lte: now },
      },
      data: {
        status: 'EXPIRED',
      },
    });
    expect(tx.promoCode.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'promo-1',
        usedCount: { gt: 0 },
      },
      data: {
        usedCount: { decrement: 1 },
      },
    });
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'BOOKING_HOLD_EXPIRED',
        entityId: 'booking-overdue',
      }),
    );
    expect(notificationsService.sendBookingEmail).toHaveBeenCalledWith(
      'EXPIRED',
      expect.objectContaining({
        bookingRef: 'GH-2026-EXP1',
        guestEmail: 'elena@example.com',
      }),
    );
  });

  it('does not decrement promo or send email if concurrent approval beat expiry', async () => {
    tx.booking.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 'booking-raced',
        bookingRef: 'GH-2026-RACE',
        status: 'PENDING',
        holdExpiresAt: new Date('2026-12-16T11:30:00.000Z'),
        checkInDate: new Date('2026-12-20T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
        nights: 2,
        displayCurrency: 'USD',
        totalAmount: '260.00',
        manualPriceOverrideAmount: null,
        promoCodeId: 'promo-1',
        guest: { fullName: 'Elena', email: 'elena@example.com', whatsappNumber: '+447700900123' },
        mealPlan: null,
        allocations: [],
      },
    ]);

    const result = await service.handleExpiredHolds(new Date('2026-12-16T12:00:00.000Z'));

    expect(result).toEqual({ skipped: false, expiredCount: 0 });
    expect(tx.promoCode.updateMany).not.toHaveBeenCalled();
    expect(auditLogService.record).not.toHaveBeenCalled();
    expect(notificationsService.sendBookingEmail).not.toHaveBeenCalled();
  });

  it('skips overlapping cron runs via in-process mutex guard', async () => {
    let resolveFirstQuery!: (rows: unknown[]) => void;
    prisma.booking.findMany.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirstQuery = resolve;
        }),
    );

    const firstRun = service.handleExpiredHolds();
    const overlappingRun = await service.handleExpiredHolds();

    expect(overlappingRun).toEqual({ skipped: true, expiredCount: 0 });
    expect(prisma.booking.findMany).toHaveBeenCalledTimes(1);

    resolveFirstQuery([]);
    expect(await firstRun).toEqual({ skipped: false, expiredCount: 0 });

    const subsequentRun = await service.handleExpiredHolds();
    expect(subsequentRun).toEqual({ skipped: false, expiredCount: 0 });
    expect(prisma.booking.findMany).toHaveBeenCalledTimes(2);
  });
});
