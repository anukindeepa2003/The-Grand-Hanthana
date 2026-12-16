import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { EncryptionService } from '../../common/crypto/encryption.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { AvailabilityService } from '../availability/availability.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PricingService } from '../pricing/pricing.service';
import type { BookingQuote } from '../pricing/pricing.types';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingsController } from './bookings.controller';
import { BookingsService, TooManyRequestsException } from './bookings.service';

function makeSetting(overrides: Record<string, unknown> = {}) {
  return {
    id: 'default',
    propertyName: 'The Grand Hanthana',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    address: 'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka',
    timezone: 'Asia/Colombo',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    pendingHoldHours: 24,
    maxActivePendingPerGuest: 2,
    turnstileSiteKey: null,
    turnstileSecretEncrypted: null,
    directBookingEnabled: true,
    enableResidentTier: true,
    usdToLkrRate: '320.00',
    whatsappConfirmTemplate:
      'Confirmed {{bookingRef}} {{checkInDate}} to {{checkOutDate}} total {{totalFormatted}}',
    whatsappDeclineTemplate: 'Declined {{bookingRef}}',
    whatsappGuestInquiryTemplate: 'Inquiry {{bookingRef}}',
    ...overrides,
  };
}

function makeQuote(overrides: Partial<BookingQuote> = {}): BookingQuote {
  return {
    checkInDate: '2026-12-20',
    checkOutDate: '2026-12-22',
    nights: 2,
    countryCode: 'GB',
    pricingTier: 'INTERNATIONAL',
    displayCurrency: 'USD',
    secondaryCurrency: 'LKR',
    exchangeRateUsed: 320,
    adults: 2,
    children: 0,
    infants: 0,
    rooms: [
      {
        roomCategoryId: 'cat-suite',
        categorySlug: 'grand-deluxe-family-suite',
        categoryName: 'Grand Deluxe Family Suite',
        assignedAdults: 2,
        assignedChildren: 0,
        assignedInfants: 0,
        baseGuests: 2,
        maxGuests: 4,
        roomSubtotal: 260,
        extraGuestsSubtotal: 0,
        lineTotal: 260,
        nightlyBreakdown: [
          {
            date: '2026-12-20',
            baseRate: 130,
            extraAdultsCount: 0,
            extraAdultRate: 25,
            extraAdultsAmount: 0,
            extraChildrenCount: 0,
            extraChildRate: 15,
            extraChildrenAmount: 0,
            nightRoomTotal: 130,
            rateOverrideId: null,
            rateOverrideName: null,
          },
          {
            date: '2026-12-21',
            baseRate: 130,
            extraAdultsCount: 0,
            extraAdultRate: 25,
            extraAdultsAmount: 0,
            extraChildrenCount: 0,
            extraChildRate: 15,
            extraChildrenAmount: 0,
            nightRoomTotal: 130,
            rateOverrideId: null,
            rateOverrideName: null,
          },
        ],
      },
    ],
    meals: {
      selectedMealPlanId: 'mp-bb',
      selectedMealPlanCode: 'BB',
      selectedMealPlanName: 'Bed & Breakfast',
      subtotalMeals: 0,
      perRoom: [],
    },
    extras: [],
    promo: null,
    subtotalRooms: 260,
    subtotalExtraGuests: 0,
    subtotalMeals: 0,
    subtotalExtras: 0,
    discountAmount: 0,
    serviceChargePct: 0,
    serviceChargeAmount: 0,
    totalAmount: 260,
    secondaryCurrencyTotal: 83200,
    ...overrides,
  };
}

function makeBookingPayload(overrides: Record<string, unknown> = {}) {
  return {
    checkInDate: '2026-12-20',
    checkOutDate: '2026-12-22',
    countryCode: 'GB',
    adults: 2,
    children: 0,
    infants: 0,
    rooms: [{ roomCategoryId: 'cat-suite', quantity: 1 }],
    mealPlanCode: 'BB',
    extras: [],
    fullName: 'Elena Vance',
    email: 'Elena@Example.com',
    whatsappNumber: '+44 7700 900123',
    acceptedTerms: true,
    formStartedAt: Date.now() - 10_000,
    ...overrides,
  };
}

function makeDbBooking(overrides: Record<string, unknown> = {}) {
  return {
    id: 'booking-1',
    bookingRef: 'GH-2026-A7K9',
    guestStatusToken:
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    guestId: 'guest-1',
    source: 'DIRECT_WEBSITE',
    externalRef: null,
    linkedRoomBlockId: null,
    status: 'PENDING',
    hasSyncConflict: false,
    checkInDate: new Date('2026-12-20T00:00:00.000Z'),
    checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
    nights: 2,
    adults: 2,
    children: 0,
    infants: 0,
    countryCode: 'GB',
    pricingTier: 'INTERNATIONAL',
    displayCurrency: 'USD',
    mealPlanId: 'mp-bb',
    promoCodeId: null,
    specialRequests: null,
    arrivalTimeNote: null,
    subtotalRooms: '260.00',
    subtotalExtraGuests: '0.00',
    subtotalMeals: '0.00',
    subtotalExtras: '0.00',
    discountAmount: '0.00',
    serviceChargeAmount: '0.00',
    totalAmount: '260.00',
    exchangeRateUsed: '320.00',
    priceBreakdownJson: makeQuote(),
    manualPriceOverrideAmount: null,
    manualPriceOverrideReason: null,
    holdExpiresAt: new Date(Date.now() + 24 * 3_600_000),
    approvedById: null,
    approvedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    adminInternalNotes: 'VIP guest internal secret note',
    createdAt: new Date(),
    updatedAt: new Date(),
    guest: {
      id: 'guest-1',
      fullName: 'Elena Vance',
      email: 'elena@example.com',
      countryCode: 'GB',
      whatsappNumber: '+447700900123',
      notes: 'Internal guest note',
    },
    mealPlan: { id: 'mp-bb', code: 'BB', name: 'Bed & Breakfast' },
    promoCode: null,
    allocations: [
      {
        id: 'alloc-1',
        bookingId: 'booking-1',
        roomCategoryId: 'cat-suite',
        roomUnitId: 'unit-1',
        assignedAdults: 2,
        assignedChildren: 0,
        assignedInfants: 0,
        nightlyBreakdownJson: [],
        lineTotal: '260.00',
        roomCategory: {
          id: 'cat-suite',
          name: 'Grand Deluxe Family Suite',
          slug: 'grand-deluxe-family-suite',
        },
        roomUnit: {
          id: 'unit-1',
          unitCode: 'GDFS-101',
          displayName: 'Grand Deluxe Family Suite #1',
        },
      },
    ],
    extras: [],
    ...overrides,
  };
}

describe('BookingsService', () => {
  let tx: Record<string, any>;
  let prisma: Record<string, any>;
  let availabilityService: {
    findContinuouslyFreeUnits: ReturnType<typeof vi.fn>;
    getOccupiedIntervalsByUnit: ReturnType<typeof vi.fn>;
  };
  let pricingService: {
    calculateQuote: ReturnType<typeof vi.fn>;
  };
  let notificationsService: {
    sendBookingEmail: ReturnType<typeof vi.fn>;
    buildBookingWhatsAppLink: ReturnType<typeof vi.fn>;
  };
  let auditLogService: {
    record: ReturnType<typeof vi.fn>;
  };
  let encryptionService: {
    decrypt: ReturnType<typeof vi.fn>;
  };
  let configService: ConfigService;
  let service: BookingsService;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'unit-1' }]),
      guest: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'guest-1',
          fullName: 'Elena Vance',
          email: 'elena@example.com',
          countryCode: 'GB',
          whatsappNumber: '+447700900123',
        }),
        update: vi.fn(),
      },
      booking: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) =>
          makeDbBooking({
            bookingRef: data.bookingRef,
            guestStatusToken: data.guestStatusToken,
            holdExpiresAt: data.holdExpiresAt,
            status: data.status ?? 'PENDING',
            promoCodeId: data.promoCodeId ?? null,
          }),
        ),
        update: vi.fn().mockImplementation(async ({ data }) =>
          makeDbBooking({
            ...data,
          }),
        ),
      },
      bookingRoomAllocation: {
        update: vi.fn().mockResolvedValue({}),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      promoCode: {
        update: vi.fn().mockResolvedValue({
          id: 'promo-1',
          isActive: true,
          usedCount: 1,
          maxUses: 10,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      roomBlock: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      roomUnit: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'unit-1',
            categoryId: 'cat-suite',
            unitCode: 'GDFS-101',
            displayName: 'Grand Deluxe Family Suite #1',
            isActive: true,
          },
        ]),
      },
    };

    prisma = {
      siteSetting: {
        findUnique: vi.fn().mockResolvedValue(makeSetting()),
      },
      booking: {
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      guest: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      roomBlock: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        delete: vi.fn(),
      },
      roomUnit: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    };

    availabilityService = {
      findContinuouslyFreeUnits: vi.fn().mockResolvedValue([
        {
          id: 'unit-1',
          categoryId: 'cat-suite',
          unitCode: 'GDFS-101',
          displayName: 'Grand Deluxe Family Suite #1',
          floorLabel: 'Upper Ridge Wing',
          minAdjacentGapDays: 0,
        },
      ]),
      getOccupiedIntervalsByUnit: vi.fn().mockResolvedValue(new Map([['unit-1', []]])),
    };

    pricingService = {
      calculateQuote: vi.fn().mockResolvedValue(makeQuote()),
    };

    notificationsService = {
      sendBookingEmail: vi.fn().mockResolvedValue({ sent: true }),
      buildBookingWhatsAppLink: vi
        .fn()
        .mockImplementation(
          async (booking, templateKey: 'confirm' | 'decline' | 'guestInquiry') =>
            `https://wa.me/94710232344?text=${encodeURIComponent(
              `${templateKey}:${booking.bookingRef}:${booking.checkInDate}-${booking.checkOutDate}:${booking.totalFormatted}`,
            )}`,
        ),
    };

    auditLogService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    encryptionService = {
      decrypt: vi.fn().mockReturnValue('turnstile-secret-plain'),
    };

    configService = {
      get: vi.fn().mockReturnValue('http://localhost:3000'),
    } as unknown as ConfigService;

    service = new BookingsService(
      prisma as unknown as PrismaService,
      availabilityService as unknown as AvailabilityService,
      pricingService as unknown as PricingService,
      notificationsService as unknown as NotificationsService,
      auditLogService as unknown as AuditLogService,
      encryptionService as unknown as EncryptionService,
      configService,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects filled honeypot with 400 BadRequestException', async () => {
    await expect(
      service.createBooking(makeBookingPayload({ honeypot: 'spam-bot' })),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects formFillMs < 2000 and rapid formStartedAt with 400 BadRequestException', async () => {
    await expect(
      service.createBooking(makeBookingPayload({ formFillMs: 1200 })),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createBooking(
        makeBookingPayload({ formStartedAt: Date.now() - 500 }),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects when directBookingEnabled = false with 503 ServiceUnavailableException', async () => {
    prisma.siteSetting.findUnique.mockResolvedValueOnce(
      makeSetting({ directBookingEnabled: false }),
    );

    await expect(
      service.createBooking(makeBookingPayload()),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('verifies Turnstile token when configured and rejects invalid tokens with 400', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeSetting({
        turnstileSiteKey: 'site-key-1',
        turnstileSecretEncrypted: 'enc-secret',
      }),
    );

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false }), { status: 200 }),
      );

    await expect(
      service.createBooking(
        makeBookingPayload({ turnstileToken: 'bad-token' }),
        '203.0.113.10',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(encryptionService.decrypt).toHaveBeenCalledWith('enc-secret');
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('rejects when guest has >= maxActivePendingPerGuest unexpired PENDING holds with 429', async () => {
    prisma.booking.count.mockResolvedValueOnce(2);

    await expect(
      service.createBooking(makeBookingPayload()),
    ).rejects.toThrow(TooManyRequestsException);
  });

  it('creates PENDING booking, increments promo usage, and succeeds even if SMTP fails', async () => {
    pricingService.calculateQuote.mockResolvedValueOnce(
      makeQuote({
        promo: {
          id: 'promo-1',
          code: 'HANTHANA10',
          description: '10% off',
          discountType: 'PERCENT',
          discountValue: 10,
          discountAmount: 26,
        },
        discountAmount: 26,
        totalAmount: 234,
      }),
    );
    notificationsService.sendBookingEmail.mockResolvedValue({
      sent: false,
      error: 'SMTP timeout',
    });

    const result = await service.createBooking(makeBookingPayload());

    expect(result.bookingRef).toMatch(/^GH-\d{4}-[A-Z0-9]{4}$/);
    expect(result.guestStatusToken).toMatch(/^[0-9a-f]{64}$/);
    expect(result.statusUrl).toContain(result.bookingRef);
    expect(result.holdExpiresAt).toBeInstanceOf(Date);
    expect(result.guestWhatsappLink).toContain('https://wa.me/');
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.promoCode.update).toHaveBeenCalledWith({
      where: { id: 'promo-1' },
      data: { usedCount: { increment: 1 } },
    });
    expect(notificationsService.sendBookingEmail).toHaveBeenCalledWith(
      'RECEIVED_GUEST',
      expect.objectContaining({ bookingRef: result.bookingRef }),
    );
    expect(notificationsService.sendBookingEmail).toHaveBeenCalledWith(
      'RECEIVED_STAFF',
      expect.objectContaining({ bookingRef: result.bookingRef }),
    );
  });

  it('approves PENDING booking: clears holdExpiresAt, sets CONFIRMED, sends APPROVED email, and returns whatsappConfirmUrl', async () => {
    const pendingBooking = makeDbBooking({ status: 'PENDING' });
    const confirmedBooking = makeDbBooking({
      status: 'CONFIRMED',
      holdExpiresAt: null,
      approvedById: 'admin-1',
      approvedAt: new Date(),
    });
    prisma.booking.findUnique.mockResolvedValueOnce(pendingBooking);
    tx.booking.findUnique.mockResolvedValueOnce(pendingBooking);
    tx.booking.update.mockResolvedValueOnce(confirmedBooking);

    const res = await service.approveBooking('booking-1', 'admin-1', '127.0.0.1');

    expect(res.booking.status).toBe('CONFIRMED');
    expect(res.booking.holdExpiresAt).toBeNull();
    expect(tx.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CONFIRMED',
          holdExpiresAt: null,
          approvedById: 'admin-1',
        }),
      }),
    );
    expect(notificationsService.sendBookingEmail).toHaveBeenCalledWith(
      'APPROVED',
      expect.objectContaining({ bookingRef: 'GH-2026-A7K9' }),
    );
    const decodedWa = decodeURIComponent(res.whatsappConfirmUrl ?? '');
    expect(decodedWa).toContain('GH-2026-A7K9');
    expect(decodedWa).toContain('2026-12-20-2026-12-22');
    expect(decodedWa).toContain('USD 260.00');
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'BOOKING_APPROVED',
        entityId: 'booking-1',
      }),
    );
  });

  it('re-approving an EXPIRED booking throws 409 if no unit is free, and reassigns to a free sibling unit if available', async () => {
    const expiredBooking = makeDbBooking({ status: 'EXPIRED' });
    prisma.booking.findUnique.mockResolvedValueOnce(expiredBooking);
    tx.booking.findUnique.mockResolvedValueOnce(expiredBooking);
    availabilityService.findContinuouslyFreeUnits.mockResolvedValueOnce([]);

    await expect(
      service.approveBooking('booking-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);

    // Second attempt: unit-1 is taken, sibling unit-2 is free -> reassigns and succeeds!
    prisma.booking.findUnique.mockResolvedValueOnce(expiredBooking);
    tx.booking.findUnique.mockResolvedValueOnce(expiredBooking);
    availabilityService.findContinuouslyFreeUnits.mockResolvedValueOnce([
      {
        id: 'unit-2',
        categoryId: 'cat-suite',
        unitCode: 'GDFS-102',
        displayName: 'Grand Deluxe Family Suite #2',
        floorLabel: 'Upper Ridge Wing',
        minAdjacentGapDays: 0,
      },
    ]);
    tx.booking.update.mockResolvedValueOnce(
      makeDbBooking({ status: 'CONFIRMED', holdExpiresAt: null }),
    );

    const res = await service.approveBooking('booking-1', 'admin-1');
    expect(res.booking.status).toBe('CONFIRMED');
    expect(tx.bookingRoomAllocation.update).toHaveBeenCalledWith({
      where: { id: 'alloc-1' },
      data: { roomUnitId: 'unit-2' },
    });
  });

  it('declining a PENDING booking transitions to DECLINED, decrements promo usedCount, and returns whatsappDeclineUrl', async () => {
    const pendingBooking = makeDbBooking({
      status: 'PENDING',
      promoCodeId: 'promo-1',
    });
    prisma.booking.findUnique.mockResolvedValueOnce(pendingBooking);
    tx.booking.findUnique.mockResolvedValueOnce(pendingBooking);
    tx.booking.update.mockResolvedValueOnce(
      makeDbBooking({ status: 'DECLINED', holdExpiresAt: null }),
    );

    const res = await service.declineBooking(
      'booking-1',
      { reason: 'No rooms available' },
      'admin-1',
    );

    expect(res.booking.status).toBe('DECLINED');
    expect(tx.promoCode.updateMany).toHaveBeenCalledWith({
      where: { id: 'promo-1', usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
    expect(notificationsService.sendBookingEmail).toHaveBeenCalledWith(
      'DECLINED',
      expect.objectContaining({
        bookingRef: 'GH-2026-A7K9',
        declineReason: 'No rooms available',
      }),
    );
    expect(decodeURIComponent(res.whatsappDeclineUrl ?? '')).toContain(
      'decline:GH-2026-A7K9',
    );
  });

  it('getGuestBookingStatus rejects wrong token with 404 and returns sanitized payload on valid token', async () => {
    const dbBooking = makeDbBooking();
    prisma.booking.findUnique.mockResolvedValue(dbBooking);

    await expect(
      service.getGuestBookingStatus('GH-2026-A7K9', 'wrong-token'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.getGuestBookingStatus(
        'GH-2026-A7K9',
        'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
      ),
    ).rejects.toThrow(NotFoundException);

    const valid = await service.getGuestBookingStatus(
      'GH-2026-A7K9',
      dbBooking.guestStatusToken,
    );

    expect(valid.bookingRef).toBe('GH-2026-A7K9');
    expect(valid.status).toBe('PENDING');
    expect(valid.guestWhatsappLink).toContain('https://wa.me/');
    expect((valid as Record<string, unknown>).adminInternalNotes).toBeUndefined();
    expect((valid as Record<string, unknown>).guestStatusToken).toBeUndefined();
  });

  it('promoteBlockToBooking links linkedRoomBlockId, maps channel source, and rejects double promotion with 409', async () => {
    const icalBlock = {
      id: 'blk-1',
      roomUnitId: 'unit-1',
      source: 'ICAL_IMPORT',
      icalFeedId: 'feed-1',
      externalUid: 'bcom-12345',
      channelName: 'BOOKING_COM',
      summary: 'Booking.com Reservation',
      startDate: new Date('2026-12-20T00:00:00.000Z'),
      endDate: new Date('2026-12-23T00:00:00.000Z'),
      roomUnit: {
        id: 'unit-1',
        categoryId: 'cat-suite',
        unitCode: 'GDFS-101',
        displayName: 'Grand Deluxe Family Suite #1',
        category: {
          id: 'cat-suite',
          name: 'Grand Deluxe Family Suite',
          slug: 'grand-deluxe-family-suite',
          intlBaseRateUsd: '130.00',
          localBaseRateLkr: '35000.00',
        },
      },
      promotedBooking: null,
    };

    tx.roomBlock.findUnique.mockResolvedValueOnce(icalBlock);
    tx.booking.create.mockResolvedValueOnce(
      makeDbBooking({
        linkedRoomBlockId: 'blk-1',
        source: 'BOOKING_COM',
        status: 'CONFIRMED',
      }),
    );

    const promoted = await service.promoteBlockToBooking(
      'blk-1',
      {
        fullName: 'Lucas Meyer',
        email: 'lucas@example.de',
        whatsappNumber: '+491701234567',
        countryCode: 'DE',
        adults: 2,
      },
      'admin-1',
    );

    expect(promoted.booking.linkedRoomBlockId).toBe('blk-1');
    expect(promoted.booking.source).toBe('BOOKING_COM');
    expect(promoted.booking.status).toBe('CONFIRMED');

    tx.roomBlock.findUnique.mockResolvedValueOnce({
      ...icalBlock,
      promotedBooking: { id: 'booking-1', bookingRef: 'GH-2026-A7K9' },
    });

    await expect(
      service.promoteBlockToBooking(
        'blk-1',
        {
          fullName: 'Lucas Meyer',
          whatsappNumber: '+491701234567',
        },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects PATCH manualPriceOverrideAmount without manualPriceOverrideReason (400)', async () => {
    const existing = makeDbBooking({ status: 'CONFIRMED' });
    prisma.booking.findUnique.mockResolvedValueOnce(existing);
    tx.booking.findUnique.mockResolvedValueOnce(existing);

    await expect(
      service.updateAdminBooking(
        'booking-1',
        { manualPriceOverrideAmount: 200 },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces RBAC metadata on AdminBookingsController and 5/hr throttle on BookingsController.create', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminBookingsController),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', BookingsController.prototype.create),
    ).toBe(5);
    expect(
      Reflect.getMetadata('THROTTLER:TTLdefault', BookingsController.prototype.create),
    ).toBe(3_600_000);
  });

  it('Round 1 #1: overdue PENDING approval locks units, rejects with 409 if unit is taken, and does not double-increment promo when approved', async () => {
    const overduePending = makeDbBooking({
      status: 'PENDING',
      holdExpiresAt: new Date(Date.now() - 60_000),
      promoCodeId: 'promo-1',
    });
    prisma.booking.findUnique.mockResolvedValueOnce(overduePending);
    tx.booking.findUnique.mockResolvedValueOnce(overduePending);
    availabilityService.findContinuouslyFreeUnits.mockResolvedValueOnce([]);

    await expect(
      service.approveBooking('booking-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);

    // When a sibling unit is free, overdue PENDING reassigns & confirms WITHOUT re-incrementing promo
    prisma.booking.findUnique.mockResolvedValueOnce(overduePending);
    tx.booking.findUnique.mockResolvedValueOnce(overduePending);
    availabilityService.findContinuouslyFreeUnits.mockResolvedValueOnce([
      {
        id: 'unit-2',
        categoryId: 'cat-suite',
        unitCode: 'GDFS-102',
        displayName: 'Grand Deluxe Family Suite #2',
        floorLabel: 'Upper Ridge Wing',
        minAdjacentGapDays: 0,
      },
    ]);
    tx.booking.update.mockResolvedValueOnce(
      makeDbBooking({ status: 'CONFIRMED', holdExpiresAt: null, promoCodeId: 'promo-1' }),
    );

    const approved = await service.approveBooking('booking-1', 'admin-1');
    expect(approved.booking.status).toBe('CONFIRMED');
    expect(tx.bookingRoomAllocation.update).toHaveBeenCalledWith({
      where: { id: 'alloc-1' },
      data: { roomUnitId: 'unit-2' },
    });
    expect(tx.promoCode.update).not.toHaveBeenCalled();
  });

  it('Round 1 #2: approveBooking, declineBooking, cancelBooking, and updateAdminBooking acquire SELECT ... FOR UPDATE on Booking row', async () => {
    const rawSqlCalls = (): string[] =>
      tx.$queryRaw.mock.calls.map((call: [TemplateStringsArray, ...unknown[]]) =>
        call[0].join(' '),
      );

    // approveBooking
    const pending1 = makeDbBooking({ status: 'PENDING' });
    prisma.booking.findUnique.mockResolvedValueOnce(pending1);
    tx.booking.findUnique.mockResolvedValueOnce(pending1);
    tx.booking.update.mockResolvedValueOnce(makeDbBooking({ status: 'CONFIRMED', holdExpiresAt: null }));
    await service.approveBooking('booking-1', 'admin-1');
    expect(rawSqlCalls().some((sql) => /SELECT id FROM "Booking".*FOR UPDATE/i.test(sql))).toBe(true);

    // declineBooking
    tx.$queryRaw.mockClear();
    prisma.booking.findUnique.mockResolvedValueOnce(pending1);
    tx.booking.findUnique.mockResolvedValueOnce(pending1);
    tx.booking.update.mockResolvedValueOnce(makeDbBooking({ status: 'DECLINED', holdExpiresAt: null }));
    await service.declineBooking('booking-1', {}, 'admin-1');
    expect(rawSqlCalls().some((sql) => /SELECT id FROM "Booking".*FOR UPDATE/i.test(sql))).toBe(true);

    // cancelBooking
    tx.$queryRaw.mockClear();
    const confirmed = makeDbBooking({ status: 'CONFIRMED' });
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.update.mockResolvedValueOnce(makeDbBooking({ status: 'CANCELLED' }));
    await service.cancelBooking('booking-1', {}, 'admin-1');
    expect(rawSqlCalls().some((sql) => /SELECT id FROM "Booking".*FOR UPDATE/i.test(sql))).toBe(true);

    // updateAdminBooking
    tx.$queryRaw.mockClear();
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.update.mockResolvedValueOnce(confirmed);
    await service.updateAdminBooking('booking-1', { adminInternalNotes: 'Updated note' }, 'admin-1');
    expect(rawSqlCalls().some((sql) => /SELECT id FROM "Booking".*FOR UPDATE/i.test(sql))).toBe(true);
  });

  it('Round 1 #3: updateAdminBooking rejects date/unit edit on CANCELLED booking (400) and recalculates pricing on date/guest/category change', async () => {
    const cancelled = makeDbBooking({ status: 'CANCELLED' });
    prisma.booking.findUnique.mockResolvedValueOnce(cancelled);
    tx.booking.findUnique.mockResolvedValueOnce(cancelled);

    await expect(
      service.updateAdminBooking(
        'booking-1',
        { checkInDate: '2026-12-25', checkOutDate: '2026-12-27' },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    // Active CONFIRMED booking date/guest change triggers authoritative PricingService recalculation
    const confirmed = makeDbBooking({ status: 'CONFIRMED' });
    const recalculatedQuote = makeQuote({
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-23',
      nights: 3,
      adults: 3,
      subtotalRooms: 390,
      subtotalExtraGuests: 75,
      totalAmount: 465,
      rooms: [
        {
          ...makeQuote().rooms[0],
          assignedAdults: 3,
          roomSubtotal: 390,
          extraGuestsSubtotal: 75,
          lineTotal: 465,
        },
      ],
    });
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.findUnique.mockResolvedValueOnce(confirmed);
    pricingService.calculateQuote.mockResolvedValueOnce(recalculatedQuote);
    tx.booking.update.mockResolvedValueOnce(
      makeDbBooking({
        status: 'CONFIRMED',
        nights: 3,
        adults: 3,
        totalAmount: '465.00',
        priceBreakdownJson: recalculatedQuote,
      }),
    );

    const updated = await service.updateAdminBooking(
      'booking-1',
      { checkOutDate: '2026-12-23', adults: 3 },
      'admin-1',
    );

    expect(pricingService.calculateQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-23',
        adults: 3,
      }),
      expect.objectContaining({
        skipSameDayCutoff: true,
        includeUnpublished: true,
      }),
    );
    expect(tx.bookingRoomAllocation.update).toHaveBeenCalledWith({
      where: { id: 'alloc-1' },
      data: expect.objectContaining({
        assignedAdults: 3,
        lineTotal: 465,
      }),
    });
    expect(tx.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          subtotalRooms: 390,
          subtotalExtraGuests: 75,
          totalAmount: 465,
          priceBreakdownJson: recalculatedQuote,
        }),
      }),
    );
    expect(updated.booking.totalAmount).toBe(465);
  });

  it('Round 1 #4: createManualBooking passes skipSameDayCutoff and includeUnpublished for afternoon same-day walk-ins', async () => {
    const afternoonColombo = new Date('2026-12-16T08:30:00.000Z'); // 14:00 Asia/Colombo
    tx.booking.create.mockResolvedValueOnce(
      makeDbBooking({
        source: 'MANUAL_ADMIN',
        status: 'CONFIRMED',
        checkInDate: new Date('2026-12-16T00:00:00.000Z'),
        checkOutDate: new Date('2026-12-18T00:00:00.000Z'),
        holdExpiresAt: null,
      }),
    );

    const res = await service.createManualBooking(
      makeBookingPayload({
        checkInDate: '2026-12-16',
        checkOutDate: '2026-12-18',
      }),
      'admin-1',
      '10.0.0.1',
      { now: afternoonColombo },
    );

    expect(res.booking.status).toBe('CONFIRMED');
    expect(pricingService.calculateQuote).toHaveBeenCalledWith(
      expect.objectContaining({ checkInDate: '2026-12-16' }),
      expect.objectContaining({
        now: afternoonColombo,
        skipSameDayCutoff: true,
        includeUnpublished: true,
      }),
    );
  });

  it('Round 1 #5: approveBooking returns whatsappConfirmUrl: null instead of 500 when WhatsApp number has no digits', async () => {
    const pending = makeDbBooking({
      status: 'PENDING',
      guest: {
        id: 'guest-1',
        fullName: 'Walk-in Guest',
        email: 'walkin@example.com',
        countryCode: 'LK',
        whatsappNumber: 'N/A',
      },
    });
    const confirmed = makeDbBooking({
      status: 'CONFIRMED',
      holdExpiresAt: null,
      guest: pending.guest,
    });
    prisma.booking.findUnique.mockResolvedValueOnce(pending);
    tx.booking.findUnique.mockResolvedValueOnce(pending);
    tx.booking.update.mockResolvedValueOnce(confirmed);
    notificationsService.buildBookingWhatsAppLink.mockRejectedValueOnce(
      new Error('WhatsApp phone number must contain at least one digit'),
    );

    const res = await service.approveBooking('booking-1', 'admin-1');
    expect(res.booking.status).toBe('CONFIRMED');
    expect(res.whatsappConfirmUrl).toBeNull();
  });

  it('accepts valid Turnstile verification and proceeds to create booking', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeSetting({
        turnstileSiteKey: 'site-key-1',
        turnstileSecretEncrypted: 'enc-secret',
      }),
    );

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), { status: 200 }),
      );

    const res = await service.createBooking(
      makeBookingPayload({ turnstileToken: 'valid-token' }),
      '203.0.113.10',
    );

    expect(res.bookingRef).toMatch(/^GH-\d{4}-[A-Z0-9]{4}$/);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects with 409 ConflictException when promoCode exceeds maxUses concurrently inside transaction', async () => {
    pricingService.calculateQuote.mockResolvedValueOnce(
      makeQuote({
        promo: {
          id: 'promo-1',
          code: 'LIMITED1',
          description: 'Single use',
          discountType: 'PERCENT',
          discountValue: 10,
          discountAmount: 26,
        },
        discountAmount: 26,
        totalAmount: 234,
      }),
    );
    tx.promoCode.update.mockResolvedValueOnce({
      id: 'promo-1',
      isActive: true,
      usedCount: 2,
      maxUses: 1,
    });

    await expect(service.createBooking(makeBookingPayload())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('creates manual CONFIRMED booking with manualPriceOverrideAmount + reason and records AuditLog', async () => {
    await expect(
      service.createManualBooking(
        {
          ...makeBookingPayload(),
          manualPriceOverrideAmount: 200,
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    const manualCreated = makeDbBooking({
      source: 'MANUAL_ADMIN',
      status: 'CONFIRMED',
      holdExpiresAt: null,
      manualPriceOverrideAmount: '200.00',
      manualPriceOverrideReason: 'Walk-in negotiated rate',
    });
    tx.booking.create.mockResolvedValueOnce(manualCreated);

    const res = await service.createManualBooking(
      {
        ...makeBookingPayload(),
        manualPriceOverrideAmount: 200,
        manualPriceOverrideReason: 'Walk-in negotiated rate',
      },
      'admin-1',
      '10.0.0.1',
    );

    expect(res.booking.source).toBe('MANUAL_ADMIN');
    expect(res.booking.status).toBe('CONFIRMED');
    expect(res.booking.effectiveTotal).toBe(200);
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'MANUAL_BOOKING_CREATED',
        userId: 'admin-1',
      }),
    );
  });

  it('cancels CONFIRMED booking, stores reason, decrements promo usedCount, and rejects EXPIRED bookings', async () => {
    const confirmed = makeDbBooking({
      status: 'CONFIRMED',
      promoCodeId: 'promo-1',
    });
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.update.mockResolvedValueOnce(
      makeDbBooking({
        status: 'CANCELLED',
        cancellationReason: 'Guest flight cancelled',
      }),
    );

    const res = await service.cancelBooking(
      'booking-1',
      { cancellationReason: 'Guest flight cancelled' },
      'admin-1',
    );
    expect(res.booking.status).toBe('CANCELLED');
    expect(res.booking.cancellationReason).toBe('Guest flight cancelled');
    expect(tx.promoCode.updateMany).toHaveBeenCalledWith({
      where: { id: 'promo-1', usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });

    const expired = makeDbBooking({ status: 'EXPIRED' });
    prisma.booking.findUnique.mockResolvedValueOnce(expired);
    await expect(
      service.cancelBooking('booking-1', {}, 'admin-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('updateAdminBooking checks availability with excludeBookingId inside FOR UPDATE tx and validates CHECKED_IN transitions', async () => {
    const confirmed = makeDbBooking({ status: 'CONFIRMED' });
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);
    tx.booking.findUnique.mockResolvedValueOnce(confirmed);
    availabilityService.getOccupiedIntervalsByUnit.mockResolvedValueOnce(
      new Map([
        [
          'unit-1',
          [
            {
              start: '2026-12-21',
              end: '2026-12-23',
              source: 'BOOKING',
              bookingId: 'other-booking',
            },
          ],
        ],
      ]),
    );

    await expect(
      service.updateAdminBooking(
        'booking-1',
        { checkInDate: '2026-12-20', checkOutDate: '2026-12-24' },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);

    expect(availabilityService.getOccupiedIntervalsByUnit).toHaveBeenCalledWith(
      ['unit-1'],
      '2026-12-20',
      '2026-12-24',
      expect.objectContaining({ excludeBookingId: 'booking-1' }),
    );

    const pending = makeDbBooking({ status: 'PENDING' });
    prisma.booking.findUnique.mockResolvedValueOnce(pending);
    tx.booking.findUnique.mockResolvedValueOnce(pending);
    await expect(
      service.updateAdminBooking(
        'booking-1',
        { status: 'CHECKED_IN' },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('creates and deletes MANUAL_ADMIN blocks while rejecting direct deletion of ICAL_IMPORT blocks', async () => {
    await expect(
      service.createManualBlock(
        {
          roomUnitId: 'unit-1',
          startDate: '2026-12-22',
          endDate: '2026-12-20',
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.roomUnit.findUnique.mockResolvedValueOnce({
      id: 'unit-1',
      unitCode: 'GDFS-101',
      displayName: 'Suite #1',
    });
    prisma.roomBlock.create.mockResolvedValueOnce({
      id: 'blk-manual',
      roomUnitId: 'unit-1',
      source: 'MANUAL_ADMIN',
      channelName: 'Manual Block',
      summary: 'Deep clean',
      startDate: new Date('2026-12-20T00:00:00.000Z'),
      endDate: new Date('2026-12-22T00:00:00.000Z'),
      roomUnit: { category: { id: 'cat-suite', name: 'Suite', slug: 'suite' } },
    });

    const created = await service.createManualBlock(
      {
        roomUnitId: 'unit-1',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        summary: 'Deep clean',
      },
      'admin-1',
    );
    expect(created.block.source).toBe('MANUAL_ADMIN');
    expect(created.block.startDate).toBe('2026-12-20');

    prisma.roomBlock.findUnique.mockResolvedValueOnce({
      id: 'blk-ical',
      source: 'ICAL_IMPORT',
      startDate: new Date('2026-12-20T00:00:00.000Z'),
      endDate: new Date('2026-12-22T00:00:00.000Z'),
    });
    await expect(
      service.deleteManualBlock('blk-ical', 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    prisma.roomBlock.findUnique.mockResolvedValueOnce({
      id: 'blk-manual',
      source: 'MANUAL_ADMIN',
      startDate: new Date('2026-12-20T00:00:00.000Z'),
      endDate: new Date('2026-12-22T00:00:00.000Z'),
    });
    await service.deleteManualBlock('blk-manual', 'admin-1');
    expect(prisma.roomBlock.delete).toHaveBeenCalledWith({
      where: { id: 'blk-manual' },
    });
  });

  it('lists filtered bookings & guests and rejects missing guest with 404', async () => {
    prisma.booking.findMany.mockResolvedValueOnce([makeDbBooking()]);
    prisma.booking.count.mockResolvedValueOnce(1);

    const listRes = await service.listAdminBookings({
      status: 'PENDING',
      hasSyncConflict: 'false',
      q: 'GH-2026',
    });
    expect(listRes.total).toBe(1);
    expect(listRes.items[0].bookingRef).toBe('GH-2026-A7K9');

    prisma.guest.findMany.mockResolvedValueOnce([
      {
        id: 'guest-1',
        fullName: 'Elena Vance',
        email: 'elena@example.com',
        countryCode: 'GB',
        whatsappNumber: '+447700900123',
        _count: { bookings: 2 },
      },
    ]);
    prisma.guest.count.mockResolvedValueOnce(1);

    const guestsRes = await service.listAdminGuests({ q: 'Elena' });
    expect(guestsRes.items[0].bookingCount).toBe(2);

    prisma.guest.findUnique.mockResolvedValueOnce(null);
    await expect(service.getAdminGuestById('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
