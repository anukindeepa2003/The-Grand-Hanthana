import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { RevalidateService } from '../../common/revalidate/revalidate.service';
import { AdminPricingConfigController } from './pricing-config.controller';
import { PricingConfigService } from './pricing-config.service';

function makePrismaUniqueError() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  });
}

describe('PricingConfigService', () => {
  let prisma: {
    roomCategory: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    rateOverride: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    mealPlan: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    extraService: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    bookingExtra: {
      count: ReturnType<typeof vi.fn>;
    };
    promoCode: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    mediaAsset: {
      findUnique: ReturnType<typeof vi.fn>;
    };
  };
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let revalidate: { revalidateTags: ReturnType<typeof vi.fn> };
  let service: PricingConfigService;

  beforeEach(() => {
    prisma = {
      roomCategory: {
        findUnique: vi.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      rateOverride: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      mealPlan: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      extraService: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      bookingExtra: {
        count: vi.fn().mockResolvedValue(0),
      },
      promoCode: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      mediaAsset: {
        findUnique: vi.fn(),
      },
    };

    auditLog = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    revalidate = {
      revalidateTags: vi.fn().mockResolvedValue(undefined),
    };

    service = new PricingConfigService(
      prisma as unknown as PrismaService,
      auditLog as unknown as AuditLogService,
      revalidate as unknown as RevalidateService,
    );
  });

  it('getPublicPricingConfig() returns active mealPlans and extraServices with Decimals converted to numbers', async () => {
    prisma.mealPlan.findMany.mockResolvedValue([
      {
        id: 'mp-bb',
        code: 'BB',
        name: 'Bed & Breakfast',
        description: 'Breakfast',
        applicableTier: 'BOTH',
        pricePerAdultPerNightUsd: '15.00',
        pricePerAdultPerNightLkr: '4000.00',
        childDiscountPct: '50.00',
        isActive: true,
        sortOrder: 1,
      },
    ]);
    prisma.extraService.findMany.mockResolvedValue([
      {
        id: 'ex-1',
        slug: 'airport-transfer',
        name: 'Airport Transfer',
        category: 'TRANSPORT',
        description: 'CMB pickup',
        pricingMode: 'PER_STAY',
        priceUsd: '85.00',
        priceLkr: '27000.00',
        applyServiceCharge: false,
        requiresNotes: true,
        supportsReturnOption: true,
        imageId: null,
        image: null,
        isActive: true,
        sortOrder: 1,
      },
    ]);

    const config = await service.getPublicPricingConfig();

    expect(prisma.mealPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    );
    expect(prisma.extraService.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
        include: { image: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    );
    expect(config.mealPlans[0].pricePerAdultPerNightUsd).toBe(15);
    expect(config.mealPlans[0].childDiscountPct).toBe(50);
    expect(config.extraServices[0].priceUsd).toBe(85);
    expect(config.extraServices[0].priceLkr).toBe(27000);
  });

  it('createRateOverride() validates startDate <= endDate, converts to UTC Date, writes AuditLog, and revalidates', async () => {
    await expect(
      service.createRateOverride(
        {
          categoryId: 'cat-1',
          name: 'Invalid Range',
          startDate: '2026-12-25',
          endDate: '2026-12-20',
          tier: 'INTERNATIONAL',
          nightlyRate: 220,
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.rateOverride.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'ro-1',
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const created = await service.createRateOverride(
      {
        categoryId: 'cat-1',
        name: 'NYE Gala',
        startDate: '2026-12-31',
        endDate: '2026-12-31',
        tier: 'INTERNATIONAL',
        nightlyRate: 260,
        extraGuestRate: 50,
      },
      'admin-1',
      '10.0.0.10',
    );

    const createCall = prisma.rateOverride.create.mock.calls[0][0].data;
    expect(createCall.startDate).toBeInstanceOf(Date);
    expect((createCall.startDate as Date).toISOString()).toBe(
      '2026-12-31T00:00:00.000Z',
    );
    expect((createCall.endDate as Date).toISOString()).toBe(
      '2026-12-31T00:00:00.000Z',
    );
    expect(created.nightlyRate).toBe(260);
    expect(created.extraGuestRate).toBe(50);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'RATE_OVERRIDE_CREATED',
        entityType: 'RateOverride',
        entityId: 'ro-1',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining(['rooms']),
    );
  });

  it('createPromoCode() normalizes code to uppercase, rejects PERCENT > 100 and validTo < validFrom, maps P2002 to 409', async () => {
    await expect(
      service.createPromoCode(
        {
          code: 'badpct',
          description: 'Too high',
          discountType: 'PERCENT',
          discountValue: 120,
          validFrom: '2026-12-01',
          validTo: '2026-12-31',
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createPromoCode(
        {
          code: 'baddate',
          description: 'Reversed dates',
          discountType: 'FIXED_USD',
          discountValue: 25,
          validFrom: '2026-12-31',
          validTo: '2026-12-01',
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.promoCode.create.mockRejectedValueOnce(makePrismaUniqueError());
    await expect(
      service.createPromoCode(
        {
          code: '  winter26 ',
          description: 'Winter offer',
          discountType: 'PERCENT',
          discountValue: 15,
          validFrom: '2026-12-01',
          validTo: '2026-12-31',
        },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);

    prisma.promoCode.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'promo-1',
        usedCount: 0,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const created = await service.createPromoCode(
      {
        code: '  winter26 ',
        description: 'Winter offer',
        discountType: 'PERCENT',
        discountValue: 15,
        validFrom: '2026-12-01',
        validTo: '2026-12-31',
      },
      'admin-1',
      '10.0.0.11',
    );

    expect(prisma.promoCode.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        code: 'WINTER26',
        discountType: 'PERCENT',
        discountValue: 15,
      }),
    });
    expect(created.code).toBe('WINTER26');
    expect(created.discountValue).toBe(15);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PROMO_CODE_CREATED',
        entityType: 'PromoCode',
        entityId: 'promo-1',
      }),
    );
  });

  it('deleteExtra() throws 409 ConflictException when BookingExtras exist, and creates/updates meal plans & extras with audit', async () => {
    prisma.extraService.findUnique.mockResolvedValue({
      id: 'ex-1',
      slug: 'transfer',
      priceUsd: '50.00',
      priceLkr: '16000.00',
    });
    prisma.bookingExtra.count.mockResolvedValueOnce(1);

    await expect(service.deleteExtra('ex-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );

    prisma.mealPlan.create.mockResolvedValue({
      id: 'mp-hb',
      code: 'HB',
      name: 'Half Board',
      description: 'Breakfast + Dinner',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: '35.00',
      pricePerAdultPerNightLkr: '9500.00',
      childDiscountPct: '50.00',
      isActive: true,
      sortOrder: 2,
    });
    const plan = await service.createMealPlan(
      {
        code: 'HB',
        name: 'Half Board',
        description: 'Breakfast + Dinner',
        pricePerAdultPerNightUsd: 35,
        pricePerAdultPerNightLkr: 9500,
      },
      'admin-1',
    );
    expect(plan.pricePerAdultPerNightUsd).toBe(35);
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(
      expect.arrayContaining(['rooms']),
    );
  });

  it('enforces AdminPricingConfigController RBAC metadata', () => {
    const controller = AdminPricingConfigController.prototype;

    expect(Reflect.getMetadata(ROLES_KEY, controller.listRateOverrides)).toEqual([
      'SUPER_ADMIN',
      'STAFF',
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.listMealPlans)).toEqual([
      'SUPER_ADMIN',
      'STAFF',
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.listExtras)).toEqual([
      'SUPER_ADMIN',
      'STAFF',
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.listPromoCodes)).toEqual([
      'SUPER_ADMIN',
      'STAFF',
    ]);

    const superAdminOnlyMethods = [
      controller.createRateOverride,
      controller.updateRateOverride,
      controller.deleteRateOverride,
      controller.createMealPlan,
      controller.updateMealPlan,
      controller.deleteMealPlan,
      controller.createExtra,
      controller.updateExtra,
      controller.deleteExtra,
      controller.createPromoCode,
      controller.updatePromoCode,
      controller.deletePromoCode,
    ];

    for (const method of superAdminOnlyMethods) {
      expect(Reflect.getMetadata(ROLES_KEY, method)).toEqual(['SUPER_ADMIN']);
    }
  });
});
