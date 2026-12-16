import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PricingService } from '../pricing/pricing.service';
import { BookingsService } from './bookings.service';

/**
 * Deterministic in-memory row-lock coordinator simulating PostgreSQL
 * `SELECT id FROM "RoomUnit" WHERE "categoryId" = ANY(...) ... ORDER BY id FOR UPDATE`
 * across interleaved async transactions.
 */
class InMemoryPgLockHarness {
  private readonly lockedUnits = new Set<string>();
  private readonly waiters: Array<() => void> = [];
  readonly lockAcquisitionOrder: string[] = [];

  readonly siteSetting = {
    id: 'default',
    propertyName: 'The Grand Hanthana',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    timezone: 'Asia/Colombo',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    pendingHoldHours: 24,
    maxActivePendingPerGuest: 5,
    turnstileSiteKey: null,
    turnstileSecretEncrypted: null,
    directBookingEnabled: true,
    enableResidentTier: true,
    usdToLkrRate: '320.00',
    residentServiceChargePct: '10.00',
    internationalServiceChargePct: '0.00',
    freeChildMaxAge: 5,
    childMealDiscountMaxAge: 12,
    childMealDiscountPct: '50.00',
    extraChildBedRateUsd: '15.00',
    extraChildBedRateLkr: '4500.00',
    whatsappConfirmTemplate: 'Confirmed {{bookingRef}}',
    whatsappDeclineTemplate: 'Declined {{bookingRef}}',
    whatsappGuestInquiryTemplate: 'Inquiry {{bookingRef}}',
    emailBookingReceivedSubject: 'Received {{bookingRef}}',
    emailBookingReceivedBody: 'Received {{bookingRef}}',
    emailBookingApprovedSubject: 'Approved {{bookingRef}}',
    emailBookingApprovedBody: 'Approved {{bookingRef}}',
    emailBookingDeclinedSubject: 'Declined {{bookingRef}}',
    emailBookingDeclinedBody: 'Declined {{bookingRef}}',
  };

  readonly mealPlans = [
    {
      id: 'mp-ro',
      code: 'RO',
      name: 'Room Only',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '0.00',
      pricePerAdultPerNightLkr: '0.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
    {
      id: 'mp-bb',
      code: 'BB',
      name: 'Bed & Breakfast',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '10.00',
      pricePerAdultPerNightLkr: '2500.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
  ];

  readonly categories: Array<Record<string, any>>;
  readonly units: Array<Record<string, any>>;
  readonly guests: Array<Record<string, any>> = [];
  readonly bookings: Array<Record<string, any>> = [];
  readonly allocations: Array<Record<string, any>> = [];

  constructor(
    categories: Array<Record<string, any>>,
    units: Array<Record<string, any>>,
  ) {
    this.categories = categories;
    this.units = units;
  }

  private async acquireRowLocks(unitIds: string[]): Promise<void> {
    // Acquire strictly in the exact order returned by SQL ORDER BY id
    for (const unitId of unitIds) {
      while (this.lockedUnits.has(unitId)) {
        await new Promise<void>((resolve) => {
          this.waiters.push(resolve);
        });
      }
      this.lockedUnits.add(unitId);
      this.lockAcquisitionOrder.push(unitId);
    }
  }

  private releaseRowLocks(unitIds: Set<string>): void {
    for (const unitId of unitIds) {
      this.lockedUnits.delete(unitId);
    }
    const pending = this.waiters.splice(0);
    for (const wake of pending) {
      wake();
    }
  }

  createPrismaMock(): PrismaService {
    const readOps = (useCommittedOnly: boolean, staged?: {
      guests: Array<Record<string, any>>;
      bookings: Array<Record<string, any>>;
      allocations: Array<Record<string, any>>;
    }) => {
      const getGuests = () =>
        useCommittedOnly || !staged ? this.guests : [...this.guests, ...staged.guests];
      const getBookings = () =>
        useCommittedOnly || !staged
          ? this.bookings
          : [...this.bookings, ...staged.bookings];
      const getAllocations = () =>
        useCommittedOnly || !staged
          ? this.allocations
          : [...this.allocations, ...staged.allocations];

      return {
        siteSetting: {
          findUnique: async () => this.siteSetting,
        },
        roomCategory: {
          findMany: async ({ where }: any) => {
            const ids: string[] | undefined = where?.id?.in;
            return this.categories.filter(
              (c) =>
                (!ids || ids.includes(c.id)) &&
                (where?.isPublished === undefined ||
                  c.isPublished === where.isPublished),
            );
          },
        },
        roomUnit: {
          findMany: async ({ where }: any) => {
            return this.units
              .filter(
                (u) =>
                  (!where?.categoryId || u.categoryId === where.categoryId) &&
                  (where?.isActive === undefined || u.isActive === where.isActive) &&
                  (where?.directBookingPaused === undefined ||
                    u.directBookingPaused === where.directBookingPaused),
              )
              .sort((a, b) => a.unitCode.localeCompare(b.unitCode));
          },
        },
        mealPlan: {
          findFirst: async ({ where }: any) =>
            this.mealPlans.find(
              (m) =>
                (where?.code && m.code === where.code) ||
                (where?.id && m.id === where.id),
            ) ?? null,
          findUnique: async ({ where }: any) =>
            this.mealPlans.find(
              (m) =>
                (where?.code && m.code === where.code) ||
                (where?.id && m.id === where.id),
            ) ?? null,
        },
        rateOverride: {
          findMany: async () => [],
        },
        promoCode: {
          findFirst: async () => null,
          findUnique: async () => null,
        },
        extraService: {
          findMany: async () => [],
        },
        roomBlock: {
          findMany: async () => [],
        },
        bookingRoomAllocation: {
          findMany: async ({ where }: any) => {
            const unitIds: string[] = where?.roomUnitId?.in ?? [];
            return getAllocations()
              .filter((a) => unitIds.includes(a.roomUnitId))
              .map((a) => {
                const booking = getBookings().find((b) => b.id === a.bookingId);
                return {
                  ...a,
                  booking,
                };
              })
              .filter((a) => Boolean(a.booking));
          },
        },
        booking: {
          count: async () => 0,
          findUnique: async ({ where }: any) =>
            getBookings().find(
              (b) =>
                (where?.id && b.id === where.id) ||
                (where?.bookingRef && b.bookingRef === where.bookingRef),
            ) ?? null,
        },
        guest: {
          findFirst: async ({ where }: any) => {
            const email = where?.email?.equals?.toLowerCase();
            return (
              getGuests().find((g) => g.email.toLowerCase() === email) ?? null
            );
          },
        },
      };
    };

    const base = readOps(true);

    return {
      ...base,
      auditLog: {
        create: vi.fn().mockResolvedValue({}),
      },
      $transaction: async <T>(cb: (tx: any) => Promise<T>): Promise<T> => {
        const heldLocks = new Set<string>();
        const staged = {
          guests: [] as Array<Record<string, any>>,
          bookings: [] as Array<Record<string, any>>,
          allocations: [] as Array<Record<string, any>>,
        };
        const txOps = readOps(false, staged);

        const tx = {
          ...txOps,
          $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
            const sql = strings.join(' ');
            expect(sql).toMatch(/ORDER BY id\s+FOR UPDATE/i);
            const categoryIds = Array.isArray(values[0])
              ? (values[0] as string[])
              : [];
            const matchingUnitIds = this.units
              .filter(
                (u) =>
                  categoryIds.includes(u.categoryId) &&
                  u.isActive &&
                  !u.directBookingPaused,
              )
              .map((u) => u.id)
              .sort();

            await this.acquireRowLocks(matchingUnitIds);
            for (const uid of matchingUnitIds) {
              heldLocks.add(uid);
            }
            return matchingUnitIds.map((id) => ({ id }));
          },
          guest: {
            ...txOps.guest,
            create: async ({ data }: any) => {
              const guest = { id: randomUUID(), ...data };
              staged.guests.push(guest);
              return guest;
            },
            update: async ({ where, data }: any) => {
              const existing =
                staged.guests.find((g) => g.id === where.id) ??
                this.guests.find((g) => g.id === where.id);
              const updated = { ...existing, ...data };
              return updated;
            },
          },
          booking: {
            ...txOps.booking,
            create: async ({ data }: any) => {
              // Yield to force genuine interleaving between concurrent requests
              await new Promise((r) => setTimeout(r, 15));
              const bookingId = randomUUID();
              const bookingRecord: Record<string, any> = {
                id: bookingId,
                ...data,
                allocations: undefined,
                extras: undefined,
              };
              const createdAllocs = (data.allocations?.create ?? []).map(
                (alloc: any) => ({
                  id: randomUUID(),
                  bookingId,
                  ...alloc,
                  roomCategory: this.categories.find(
                    (c) => c.id === alloc.roomCategoryId,
                  ),
                  roomUnit: this.units.find((u) => u.id === alloc.roomUnitId),
                }),
              );
              staged.bookings.push(bookingRecord);
              staged.allocations.push(...createdAllocs);

              const guest =
                staged.guests.find((g) => g.id === data.guestId) ??
                this.guests.find((g) => g.id === data.guestId);
              return {
                ...bookingRecord,
                guest,
                mealPlan: this.mealPlans.find((m) => m.id === data.mealPlanId) ?? null,
                promoCode: null,
                allocations: createdAllocs,
                extras: [],
              };
            },
          },
        };

        try {
          const result = await cb(tx);
          this.guests.push(...staged.guests);
          this.bookings.push(...staged.bookings);
          this.allocations.push(...staged.allocations);
          return result;
        } finally {
          this.releaseRowLocks(heldLocks);
        }
      },
    } as unknown as PrismaService;
  }
}

describe('Bookings Concurrency (Review Focus #2)', () => {
  it('allows only 1 PENDING booking and throws 409 ConflictException on the concurrent race for the last free unit', async () => {
    const harness = new InMemoryPgLockHarness(
      [
        {
          id: 'cat-suite',
          slug: 'grand-deluxe-family-suite',
          name: 'Grand Deluxe Family Suite',
          isPublished: true,
          intlBaseRateUsd: '130.00',
          intlBaseGuests: 2,
          intlMaxGuests: 4,
          intlExtraGuestRateUsd: '25.00',
          intlDefaultMealPlan: {
            id: 'mp-bb',
            code: 'BB',
            name: 'Bed & Breakfast',
            applicableTier: 'BOTH',
            pricePerAdultPerNightUsd: '10.00',
            pricePerAdultPerNightLkr: '2500.00',
            childDiscountPct: '50.00',
          },
          localBaseRateLkr: '35000.00',
          localBaseGuests: 2,
          localMaxGuests: 4,
          localExtraGuestRateLkr: '4500.00',
          localDefaultMealPlan: {
            id: 'mp-ro',
            code: 'RO',
            name: 'Room Only',
            applicableTier: 'BOTH',
            pricePerAdultPerNightUsd: '0.00',
            pricePerAdultPerNightLkr: '0.00',
            childDiscountPct: '50.00',
          },
        },
      ],
      [
        {
          id: 'unit-last-suite',
          categoryId: 'cat-suite',
          unitCode: 'GDFS-101',
          displayName: 'Grand Deluxe Family Suite #1',
          floorLabel: 'Upper Ridge Wing',
          isActive: true,
          directBookingPaused: false,
        },
      ],
    );

    const prisma = harness.createPrismaMock();
    const availability = new AvailabilityService(prisma);
    const pricing = new PricingService(prisma);
    const configService = {
      get: (key: string) =>
        key === 'PUBLIC_SITE_URL' ? 'http://localhost:3000' : undefined,
    } as unknown as ConfigService;
    const notifications = new NotificationsService(prisma, configService);
    const auditLog = new AuditLogService(prisma);
    const encryption = new EncryptionService(configService);
    const bookingsService = new BookingsService(
      prisma,
      availability,
      pricing,
      notifications,
      auditLog,
      encryption,
      configService,
    );

    const futureIn = '2027-06-10';
    const futureOut = '2027-06-12';

    const payloadA = {
      checkInDate: futureIn,
      checkOutDate: futureOut,
      countryCode: 'GB',
      adults: 2,
      children: 0,
      infants: 0,
      rooms: [{ roomCategoryId: 'cat-suite', quantity: 1 }],
      mealPlanCode: 'BB' as const,
      extras: [],
      fullName: 'Guest Alpha',
      email: 'alpha@example.com',
      whatsappNumber: '+447700900001',
      acceptedTerms: true as const,
      formStartedAt: Date.now() - 5000,
    };

    const payloadB = {
      ...payloadA,
      fullName: 'Guest Beta',
      email: 'beta@example.com',
      whatsappNumber: '+447700900002',
    };

    const outcomes = await Promise.allSettled([
      bookingsService.createBooking(payloadA),
      bookingsService.createBooking(payloadB),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );
    expect(harness.bookings).toHaveLength(1);
    expect(harness.bookings[0].status).toBe('PENDING');
    expect(harness.allocations).toHaveLength(1);
    expect(harness.allocations[0].roomUnitId).toBe('unit-last-suite');
  });

  it('acquires multi-category RoomUnit locks in deterministic ORDER BY id order without deadlocking', async () => {
    const harness = new InMemoryPgLockHarness(
      [
        {
          id: 'cat-a',
          slug: 'cat-a',
          name: 'Category A',
          isPublished: true,
          intlBaseRateUsd: '100.00',
          intlBaseGuests: 2,
          intlMaxGuests: 2,
          intlExtraGuestRateUsd: '0.00',
          intlDefaultMealPlan: null,
          localBaseRateLkr: '20000.00',
          localBaseGuests: 2,
          localMaxGuests: 2,
          localExtraGuestRateLkr: '0.00',
          localDefaultMealPlan: null,
        },
        {
          id: 'cat-b',
          slug: 'cat-b',
          name: 'Category B',
          isPublished: true,
          intlBaseRateUsd: '80.00',
          intlBaseGuests: 2,
          intlMaxGuests: 2,
          intlExtraGuestRateUsd: '0.00',
          intlDefaultMealPlan: null,
          localBaseRateLkr: '16000.00',
          localBaseGuests: 2,
          localMaxGuests: 2,
          localExtraGuestRateLkr: '0.00',
          localDefaultMealPlan: null,
        },
      ],
      [
        {
          id: 'unit-01',
          categoryId: 'cat-b',
          unitCode: 'B-1',
          displayName: 'B1',
          isActive: true,
          directBookingPaused: false,
        },
        {
          id: 'unit-02',
          categoryId: 'cat-a',
          unitCode: 'A-1',
          displayName: 'A1',
          isActive: true,
          directBookingPaused: false,
        },
      ],
    );

    const prisma = harness.createPrismaMock();
    const availability = new AvailabilityService(prisma);
    const pricing = new PricingService(prisma);
    const configService = {
      get: (key: string) =>
        key === 'PUBLIC_SITE_URL' ? 'http://localhost:3000' : undefined,
    } as unknown as ConfigService;
    const bookingsService = new BookingsService(
      prisma,
      availability,
      pricing,
      new NotificationsService(prisma, configService),
      new AuditLogService(prisma),
      new EncryptionService(configService),
      configService,
    );

    const base = {
      checkInDate: '2027-07-10',
      checkOutDate: '2027-07-12',
      countryCode: 'GB',
      adults: 2,
      children: 0,
      infants: 0,
      extras: [],
      acceptedTerms: true as const,
      formStartedAt: Date.now() - 5000,
    };

    const outcomes = await Promise.allSettled([
      bookingsService.createBooking({
        ...base,
        rooms: [
          { roomCategoryId: 'cat-a', quantity: 1 },
          { roomCategoryId: 'cat-b', quantity: 1 },
        ],
        fullName: 'Guest 1',
        email: 'g1@example.com',
        whatsappNumber: '+447700900010',
      }),
      bookingsService.createBooking({
        ...base,
        rooms: [
          { roomCategoryId: 'cat-b', quantity: 1 },
          { roomCategoryId: 'cat-a', quantity: 1 },
        ],
        fullName: 'Guest 2',
        email: 'g2@example.com',
        whatsappNumber: '+447700900011',
      }),
    ]);

    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1);
    expect(harness.lockAcquisitionOrder).toEqual([
      'unit-01',
      'unit-02',
      'unit-01',
      'unit-02',
    ]);
  });
});

describe.skipIf(!process.env.LIVE_DB_TEST)(
  'Live PostgreSQL Concurrency (Review Focus #2)',
  () => {
    it('prevents double-booking the last unit under real SELECT ... FOR UPDATE', async () => {
      const prisma = new PrismaClient() as unknown as PrismaService;
      await (prisma as unknown as PrismaClient).$connect();

      const suffix = randomUUID().slice(0, 8);
      const category = await prisma.roomCategory.create({
        data: {
          slug: `race-cat-${suffix}`,
          name: `Race Category ${suffix}`,
          badgeLabel: 'SUITE',
          shortDescription: 'Concurrency test category',
          fullDescription: 'Concurrency test category',
          sizeSqm: 40,
          bedConfig: '1 King Bed',
          viewLabel: 'Hill View',
          amenitiesJson: [],
          includedPerksJson: [],
          intlBaseRateUsd: 100,
          intlBaseGuests: 2,
          intlMaxGuests: 2,
          intlExtraGuestRateUsd: 0,
          localBaseRateLkr: 25000,
          localBaseGuests: 2,
          localMaxGuests: 2,
          localExtraGuestRateLkr: 0,
          isPublished: true,
        },
      });
      const unit = await prisma.roomUnit.create({
        data: {
          categoryId: category.id,
          unitCode: `RACE-${suffix}`,
          displayName: `Race Unit ${suffix}`,
          isActive: true,
          directBookingPaused: false,
        },
      });

      const availability = new AvailabilityService(prisma);
      const pricing = new PricingService(prisma);
      const notifications = new NotificationsService(prisma);
      const auditLog = new AuditLogService(prisma);
      const encryption = new EncryptionService();
      const bookingsService = new BookingsService(
        prisma,
        availability,
        pricing,
        notifications,
        auditLog,
        encryption,
      );

      try {
        const base = {
          checkInDate: '2027-08-10',
          checkOutDate: '2027-08-12',
          countryCode: 'GB',
          adults: 2,
          children: 0,
          infants: 0,
          rooms: [{ roomCategoryId: category.id, quantity: 1 }],
          extras: [],
          acceptedTerms: true as const,
          formStartedAt: Date.now() - 5000,
        };

        const outcomes = await Promise.allSettled([
          bookingsService.createBooking({
            ...base,
            fullName: 'Live Race A',
            email: `race-a-${suffix}@example.com`,
            whatsappNumber: '+447700901111',
          }),
          bookingsService.createBooking({
            ...base,
            fullName: 'Live Race B',
            email: `race-b-${suffix}@example.com`,
            whatsappNumber: '+447700902222',
          }),
        ]);

        const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
        const rejected = outcomes.filter((o) => o.status === 'rejected');
        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(1);
        expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
          ConflictException,
        );

        const allocs = await prisma.bookingRoomAllocation.findMany({
          where: { roomUnitId: unit.id },
        });
        expect(allocs).toHaveLength(1);
      } finally {
        await prisma.booking.deleteMany({
          where: { allocations: { some: { roomUnitId: unit.id } } },
        });
        await prisma.guest.deleteMany({
          where: { email: { in: [`race-a-${suffix}@example.com`, `race-b-${suffix}@example.com`] } },
        });
        await prisma.roomUnit.delete({ where: { id: unit.id } });
        await prisma.roomCategory.delete({ where: { id: category.id } });
        await (prisma as unknown as PrismaClient).$disconnect();
      }
    });
  },
);
