import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';

function makeSiteSetting(overrides: Record<string, unknown> = {}) {
  return {
    id: 'default',
    timezone: 'Asia/Colombo',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    enableResidentTier: true,
    usdToLkrRate: '320.00',
    residentServiceChargePct: '10.00',
    internationalServiceChargePct: '0.00',
    freeChildMaxAge: 5,
    childMealDiscountMaxAge: 12,
    childMealDiscountPct: '50.00',
    extraChildBedRateUsd: '15.00',
    extraChildBedRateLkr: '4500.00',
    ...overrides,
  };
}

function makeMealPlans() {
  return {
    RO: {
      id: 'mp-ro',
      code: 'RO',
      name: 'Room Only',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '0.00',
      pricePerAdultPerNightLkr: '0.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
    BB: {
      id: 'mp-bb',
      code: 'BB',
      name: 'Bed & Breakfast',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '10.00',
      pricePerAdultPerNightLkr: '2500.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
    HB: {
      id: 'mp-hb',
      code: 'HB',
      name: 'Half Board',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '22.00',
      pricePerAdultPerNightLkr: '5500.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
    FB: {
      id: 'mp-fb',
      code: 'FB',
      name: 'Full Board',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '35.00',
      pricePerAdultPerNightLkr: '8500.00',
      childDiscountPct: '50.00',
      isActive: true,
    },
  };
}

function makeCategory(overrides: Record<string, unknown> = {}) {
  const plans = makeMealPlans();
  return {
    id: 'cat-deluxe',
    slug: 'deluxe-double-room',
    name: 'Deluxe Double Room',
    isPublished: true,
    intlBaseRateUsd: '100.00',
    intlBaseGuests: 2,
    intlMaxGuests: 3,
    intlExtraGuestRateUsd: '25.00',
    intlDefaultMealPlanId: plans.BB.id,
    intlDefaultMealPlan: plans.BB,
    localBaseRateLkr: '22000.00',
    localBaseGuests: 2,
    localMaxGuests: 3,
    localExtraGuestRateLkr: '6000.00',
    localDefaultMealPlanId: plans.RO.id,
    localDefaultMealPlan: plans.RO,
    ...overrides,
  };
}

describe('PricingService', () => {
  const nowBeforeCutoff = new Date('2026-12-16T03:00:00.000Z'); // 08:30 Asia/Colombo
  let prisma: {
    siteSetting: { findUnique: ReturnType<typeof vi.fn> };
    roomCategory: { findMany: ReturnType<typeof vi.fn> };
    mealPlan: { findFirst: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
    rateOverride: { findMany: ReturnType<typeof vi.fn> };
    promoCode: { findFirst: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
    extraService: { findMany: ReturnType<typeof vi.fn> };
  };
  let service: PricingService;
  let controller: PricingController;

  beforeEach(() => {
    const plans = makeMealPlans();
    prisma = {
      siteSetting: {
        findUnique: vi.fn().mockResolvedValue(makeSiteSetting()),
      },
      roomCategory: {
        findMany: vi.fn().mockResolvedValue([makeCategory()]),
      },
      mealPlan: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { code?: string; id?: string } }) => {
          if (where.code && where.code in plans) {
            return plans[where.code as keyof typeof plans];
          }
          if (where.id) {
            return Object.values(plans).find((p) => p.id === where.id) ?? null;
          }
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { code?: string; id?: string } }) => {
          if (where.code && where.code in plans) {
            return plans[where.code as keyof typeof plans];
          }
          if (where.id) {
            return Object.values(plans).find((p) => p.id === where.id) ?? null;
          }
          return null;
        }),
      },
      rateOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      promoCode: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      extraService: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    service = new PricingService(prisma as unknown as PrismaService);
    controller = new PricingController(service);
  });

  it('calculates Resident (LK) quote with infant free, child 50% meal discount, 10% service charge excluding return transport', async () => {
    prisma.extraService.findMany.mockResolvedValue([
      {
        id: 'ex-transfer',
        slug: 'airport-transfer',
        name: 'Airport Transfer (CMB)',
        category: 'TRANSPORT',
        pricingMode: 'PER_STAY',
        priceUsd: '85.00',
        priceLkr: '27000.00',
        applyServiceCharge: false,
        requiresNotes: true,
        supportsReturnOption: true,
        isActive: true,
      },
    ]);

    const quote = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-23',
        countryCode: 'lk',
        adults: 2,
        children: 1,
        infants: 1,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        mealPlanCode: 'HB',
        extras: [
          {
            extraServiceId: 'ex-transfer',
            quantity: 1,
            isReturnTrip: true,
            notes: 'Flight UL504 arriving 14:30',
          },
        ],
      },
      { now: nowBeforeCutoff },
    );

    // 3 nights * 22,000 = 66,000
    // 1 overflow child * 4,500 * 3 = 13,500 (infant free)
    // HB (5,500 - RO 0): 2 adults * 5,500 + 1 child * 2,750 = 13,750/night * 3 = 41,250
    // Return airport transfer: 27,000 * 1 * 2 = 54,000 (applyServiceCharge = false)
    // Service charge 10% on (66,000 + 13,500 + 41,250) = 120,750 * 0.10 = 12,075
    // Total = 120,750 + 54,000 + 12,075 = 186,825 LKR -> 186,825 / 320 = 583.83 USD
    expect(quote.pricingTier).toBe('RESIDENT');
    expect(quote.displayCurrency).toBe('LKR');
    expect(quote.secondaryCurrency).toBe('USD');
    expect(quote.exchangeRateUsed).toBe(320);
    expect(quote.nights).toBe(3);
    expect(quote.subtotalRooms).toBe(66000);
    expect(quote.subtotalExtraGuests).toBe(13500);
    expect(quote.subtotalMeals).toBe(41250);
    expect(quote.subtotalExtras).toBe(54000);
    expect(quote.discountAmount).toBe(0);
    expect(quote.serviceChargePct).toBe(10);
    expect(quote.serviceChargeAmount).toBe(12075);
    expect(quote.totalAmount).toBe(186825);
    expect(quote.secondaryCurrencyTotal).toBe(583.83);
    expect(quote.rooms).toHaveLength(1);
    expect(quote.rooms[0]).toMatchObject({
      assignedAdults: 2,
      assignedChildren: 1,
      assignedInfants: 1,
      lineTotal: 79500,
    });
  });

  it('calculates International (GB) mixed-category meal delta and treats RO on BB-included room as $0 meal surcharge', async () => {
    const plans = makeMealPlans();
    const catA = makeCategory({
      id: 'cat-a',
      slug: 'suite-bb',
      name: 'Hanthana Suite',
      intlBaseRateUsd: '150.00',
      intlDefaultMealPlanId: plans.BB.id,
      intlDefaultMealPlan: plans.BB, // $10 included
    });
    const catB = makeCategory({
      id: 'cat-b',
      slug: 'standard-ro',
      name: 'Standard Room',
      intlBaseRateUsd: '80.00',
      intlDefaultMealPlanId: plans.RO.id,
      intlDefaultMealPlan: plans.RO, // $0 included
    });
    prisma.roomCategory.findMany.mockResolvedValue([catA, catB]);

    // 2 adults in Cat A + 2 adults in Cat B, 2 nights, HB ($22)
    const hbQuote = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'GB',
        adults: 4,
        children: 0,
        infants: 0,
        rooms: [
          { roomCategoryId: 'cat-a', quantity: 1 },
          { roomCategoryId: 'cat-b', quantity: 1 },
        ],
        mealPlanCode: 'HB',
      },
      { now: nowBeforeCutoff },
    );

    // Rooms: (150 + 80) * 2 = 460 USD
    // Cat A meal delta: max(0, 22 - 10) = $12 * 2 adults * 2 nights = $48
    // Cat B meal delta: max(0, 22 - 0)  = $22 * 2 adults * 2 nights = $88
    // Total meals = 136 USD; Total = 596 USD -> 596 * 320 = 190,720 LKR
    expect(hbQuote.pricingTier).toBe('INTERNATIONAL');
    expect(hbQuote.displayCurrency).toBe('USD');
    expect(hbQuote.secondaryCurrency).toBe('LKR');
    expect(hbQuote.subtotalRooms).toBe(460);
    expect(hbQuote.subtotalMeals).toBe(136);
    expect(hbQuote.serviceChargePct).toBe(0);
    expect(hbQuote.serviceChargeAmount).toBe(0);
    expect(hbQuote.totalAmount).toBe(596);
    expect(hbQuote.secondaryCurrencyTotal).toBe(190720);
    expect(hbQuote.meals.perRoom[0].adultDeltaPerNight).toBe(12);
    expect(hbQuote.meals.perRoom[1].adultDeltaPerNight).toBe(22);

    // Selecting RO on Category A (BB included) yields $0 meal charge (never negative)
    const roOnCatA = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'GB',
        adults: 2,
        rooms: [{ roomCategoryId: 'cat-a', quantity: 1 }],
        mealPlanCode: 'RO',
      },
      { now: nowBeforeCutoff },
    );
    expect(roOnCatA.subtotalMeals).toBe(0);
    expect(roOnCatA.totalAmount).toBe(300);
  });

  it('applies highest-priority RateOverride on matching nights and rejects stays below override minNights', async () => {
    prisma.rateOverride.findMany.mockResolvedValue([
      {
        id: 'ov-low',
        categoryId: 'cat-deluxe',
        name: 'December Season',
        startDate: new Date('2026-12-20T00:00:00.000Z'),
        endDate: new Date('2026-12-26T00:00:00.000Z'),
        tier: 'INTERNATIONAL',
        nightlyRate: '130.00',
        extraGuestRate: '30.00',
        minNights: null,
        priority: 1,
        isActive: true,
        createdAt: new Date('2026-11-01T00:00:00.000Z'),
      },
      {
        id: 'ov-xmas',
        categoryId: 'cat-deluxe',
        name: 'Christmas Eve Gala',
        startDate: new Date('2026-12-24T00:00:00.000Z'),
        endDate: new Date('2026-12-24T00:00:00.000Z'),
        tier: 'INTERNATIONAL',
        nightlyRate: '200.00',
        extraGuestRate: null, // fallback to category intlExtraGuestRateUsd ($25)
        minNights: 3,
        priority: 10,
        isActive: true,
        createdAt: new Date('2026-11-02T00:00:00.000Z'),
      },
    ]);

    // 2-night stay hitting Dec 24 rejects because ov-xmas requires minNights: 3
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-23',
          checkOutDate: '2026-12-25',
          countryCode: 'US',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(/3 nights/i);

    // 3-night stay Dec 23-26 with 3 adults:
    // Dec 23: ov-low -> base 130 + extraAdult 30 = 160
    // Dec 24: ov-xmas (higher priority) -> base 200 + fallback extraAdult 25 = 225
    // Dec 25: ov-low -> base 130 + extraAdult 30 = 160
    const quote = await service.calculateQuote(
      {
        checkInDate: '2026-12-23',
        checkOutDate: '2026-12-26',
        countryCode: 'US',
        adults: 3,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
      },
      { now: nowBeforeCutoff },
    );

    expect(quote.subtotalRooms).toBe(460);
    expect(quote.subtotalExtraGuests).toBe(85);
    expect(quote.rooms[0].nightlyBreakdown.map((n) => n.rateOverrideId)).toEqual([
      'ov-low',
      'ov-xmas',
      'ov-low',
    ]);
  });

  it('validates PromoCode (PERCENT & FIXED_USD conversion) and rejects expired or maxed-out codes', async () => {
    const validPromo = {
      id: 'promo-1',
      code: 'MIST10',
      description: '10% off winter mist',
      discountType: 'PERCENT',
      discountValue: '10.00',
      applicableTier: 'BOTH',
      validFrom: new Date('2026-12-01T00:00:00.000Z'),
      validTo: new Date('2026-12-31T00:00:00.000Z'),
      minNights: 2,
      maxUses: 50,
      usedCount: 10,
      isActive: true,
    };
    prisma.promoCode.findFirst.mockResolvedValue(validPromo);

    const quote = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'LK',
        adults: 2,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        promoCode: '  mist10 ',
      },
      { now: nowBeforeCutoff },
    );

    // 2 * 22,000 = 44,000; 10% = 4,400; taxable = 39,600; 10% SC = 3,960; total = 43,560
    expect(quote.promo).toMatchObject({
      code: 'MIST10',
      discountAmount: 4400,
    });
    expect(quote.discountAmount).toBe(4400);
    expect(quote.serviceChargeAmount).toBe(3960);
    expect(quote.totalAmount).toBe(43560);

    // Expired promo
    prisma.promoCode.findFirst.mockResolvedValueOnce({
      ...validPromo,
      validTo: new Date('2026-12-15T00:00:00.000Z'),
    });
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-22',
          countryCode: 'LK',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
          promoCode: 'MIST10',
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(
      'This promo code is not recognized or is no longer active.',
    );

    // Maxed-out promo (usedCount >= maxUses)
    prisma.promoCode.findFirst.mockResolvedValueOnce({
      ...validPromo,
      maxUses: 10,
      usedCount: 10,
    });
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-22',
          countryCode: 'LK',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
          promoCode: 'MIST10',
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(
      'This promo code is not recognized or is no longer active.',
    );
  });

  it('rejects capacity overflow, validates explicit roomAllocations, and optimizes deterministic distribution', async () => {
    // 1 Deluxe room has maxGuests = 3; 4 paying guests (2 adults + 2 children) must reject
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-22',
          countryCode: 'GB',
          adults: 2,
          children: 2,
          infants: 0,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(BadRequestException);

    // 2 adults + 1 child + 2 infants in maxGuests 3 succeeds because infants do not count against maxGuests
    const withInfants = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'GB',
        adults: 2,
        children: 1,
        infants: 2,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
      },
      { now: nowBeforeCutoff },
    );
    expect(withInfants.rooms[0].assignedInfants).toBe(2);
    expect(withInfants.subtotalExtraGuests).toBe(30); // 1 overflow child * $15 * 2 nights

    // Cheaper extraGuestRate room receives overflow adult during auto-distribution
    const catExpensive = makeCategory({
      id: 'cat-exp',
      name: 'Expensive Suite',
      intlBaseRateUsd: '150.00',
      intlBaseGuests: 2,
      intlMaxGuests: 4,
      intlExtraGuestRateUsd: '50.00',
    });
    const catCheap = makeCategory({
      id: 'cat-cheap',
      name: 'Value Deluxe',
      intlBaseRateUsd: '100.00',
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: '20.00',
    });
    prisma.roomCategory.findMany.mockResolvedValue([catExpensive, catCheap]);

    const autoDist = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-21',
        countryCode: 'GB',
        adults: 5,
        rooms: [
          { roomCategoryId: 'cat-exp', quantity: 1 },
          { roomCategoryId: 'cat-cheap', quantity: 1 },
        ],
      },
      { now: nowBeforeCutoff },
    );
    expect(autoDist.subtotalExtraGuests).toBe(20);
    expect(autoDist.rooms[0].assignedAdults).toBe(2);
    expect(autoDist.rooms[1].assignedAdults).toBe(3);

    // Explicit roomAllocations exceeding room maxGuests rejects
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-21',
          countryCode: 'GB',
          adults: 5,
          rooms: [
            { roomCategoryId: 'cat-exp', quantity: 1 },
            { roomCategoryId: 'cat-cheap', quantity: 1 },
          ],
          roomAllocations: [
            { roomCategoryId: 'cat-exp', assignedAdults: 1, assignedChildren: 0, assignedInfants: 0 },
            { roomCategoryId: 'cat-cheap', assignedAdults: 4, assignedChildren: 0, assignedInfants: 0 },
          ],
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces SiteSetting stay limits, Colombo cutoff, ExtraService modes/notes, and missing SiteSetting error', async () => {
    // Same-day cutoff at 09:00 Asia/Colombo (03:30Z)
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-16',
          checkOutDate: '2026-12-18',
          countryCode: 'GB',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        },
        { now: new Date('2026-12-16T03:30:00.000Z') },
      ),
    ).rejects.toThrow(BadRequestException);

    // Missing notes when requiresNotes: true
    prisma.extraService.findMany.mockResolvedValue([
      {
        id: 'ex-note',
        slug: 'tea-walk',
        name: 'Guided Tea Estate Walk',
        category: 'ACTIVITY',
        pricingMode: 'PER_GUEST_PER_NIGHT',
        priceUsd: '12.00',
        priceLkr: '3500.00',
        applyServiceCharge: true,
        requiresNotes: true,
        supportsReturnOption: false,
        isActive: true,
      },
    ]);

    await expect(
      controller.quote({
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'GB',
        adults: 2,
        children: 1,
        infants: 1,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        extras: [{ extraServiceId: 'ex-note', quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    // With notes and PER_GUEST_PER_NIGHT (3 paying guests * 2 nights = 6x) + taxable extra
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeSiteSetting({ internationalServiceChargePct: '10.00' }),
    );
    const extraQuote = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'GB',
        adults: 2,
        children: 1,
        infants: 1,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        extras: [
          {
            extraServiceId: 'ex-note',
            quantity: 1,
            notes: 'Morning walk at 7 AM',
          },
        ],
      },
      { now: nowBeforeCutoff },
    );
    // Extras: 12 * 3 paying * 2 nights = 72 USD (applyServiceCharge = true)
    // Rooms: 200, Extra child: 15 * 2 = 30, Meals: 0
    // Taxable = 200 + 30 + 0 + 72 = 302; 10% SC = 30.20; Total = 332.20
    expect(extraQuote.subtotalExtras).toBe(72);
    expect(extraQuote.serviceChargeAmount).toBe(30.2);
    expect(extraQuote.totalAmount).toBe(332.2);

    // Missing SiteSetting
    prisma.siteSetting.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-22',
          countryCode: 'GB',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        },
        { now: nowBeforeCutoff },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('falls back LK to INTERNATIONAL when enableResidentTier is false, converts FIXED_USD promos on Resident tier, and caps discounts cleanly', async () => {
    // enableResidentTier = false forces LK into INTERNATIONAL USD
    prisma.siteSetting.findUnique.mockResolvedValueOnce(
      makeSiteSetting({ enableResidentTier: false }),
    );
    const forcedIntl = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        countryCode: 'LK',
        adults: 2,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
      },
      { now: nowBeforeCutoff },
    );
    expect(forcedIntl.pricingTier).toBe('INTERNATIONAL');
    expect(forcedIntl.displayCurrency).toBe('USD');
    expect(forcedIntl.totalAmount).toBe(200);

    // FIXED_USD $200 promo on Resident 1-night stay (22,000 LKR room):
    // 200 * 320 = 64,000 LKR, capped at room+meal subtotal 22,000 LKR -> 0 total
    prisma.promoCode.findFirst.mockResolvedValueOnce({
      id: 'promo-usd',
      code: 'VIP200',
      description: 'USD 200 voucher',
      discountType: 'FIXED_USD',
      discountValue: '200.00',
      applicableTier: 'BOTH',
      validFrom: new Date('2026-12-01T00:00:00.000Z'),
      validTo: new Date('2026-12-31T00:00:00.000Z'),
      minNights: null,
      maxUses: null,
      usedCount: 0,
      isActive: true,
    });
    const cappedResident = await service.calculateQuote(
      {
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-21',
        countryCode: 'LK',
        adults: 2,
        rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
        promoCode: 'VIP200',
      },
      { now: nowBeforeCutoff },
    );
    expect(cappedResident.discountAmount).toBe(22000);
    expect(cappedResident.serviceChargeAmount).toBe(0);
    expect(cappedResident.totalAmount).toBe(0);
  });

  it('supports skipSameDayCutoff and includeUnpublished options for admin manual bookings and stay edits', async () => {
    const afterCutoffNow = new Date('2026-12-16T08:30:00.000Z'); // 14:00 Asia/Colombo (> 09:00 cutoff)
    const unpublishedCategory = makeCategory({
      id: 'cat-unpub',
      slug: 'hidden-suite',
      name: 'Hidden Suite',
      isPublished: false,
    });
    prisma.roomCategory.findMany.mockResolvedValue([unpublishedCategory]);

    await expect(
      service.calculateQuote(
        {
          checkInDate: '2026-12-16',
          checkOutDate: '2026-12-18',
          countryCode: 'GB',
          adults: 2,
          rooms: [{ roomCategoryId: 'cat-unpub', quantity: 1 }],
        },
        { now: afterCutoffNow },
      ),
    ).rejects.toThrow(BadRequestException);

    const adminQuote = await service.calculateQuote(
      {
        checkInDate: '2026-12-16',
        checkOutDate: '2026-12-18',
        countryCode: 'GB',
        adults: 2,
        rooms: [{ roomCategoryId: 'cat-unpub', quantity: 1 }],
      },
      {
        now: afterCutoffNow,
        skipSameDayCutoff: true,
        includeUnpublished: true,
      },
    );

    expect(adminQuote.totalAmount).toBe(200);
    expect(prisma.roomCategory.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: { in: ['cat-unpub'] } },
      }),
    );
  });
});
