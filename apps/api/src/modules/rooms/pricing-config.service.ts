import { isValidIsoDate, MealPlanCodeSchema } from '@hanthana/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RevalidateService } from '../../common/revalidate/revalidate.service';
import {
  assertMediaAssetsExist,
  isPrismaErrorCode,
  type MealPlanLike,
  parseOrThrow,
  serializeMealPlan,
  toIsoDateString,
  toUtcCalendarDate,
} from './rooms.service';

const IsoDateField = z
  .string()
  .refine(isValidIsoDate, 'Expected valid YYYY-MM-DD calendar date');

const SlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens');

const ApplicableTierSchema = z.enum(['BOTH', 'RESIDENT', 'INTERNATIONAL']);
const PricingTierSchema = z.enum(['INTERNATIONAL', 'RESIDENT']);

const RateOverrideBaseSchema = z.object({
  categoryId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(120),
  startDate: IsoDateField,
  endDate: IsoDateField,
  tier: PricingTierSchema,
  nightlyRate: z.number().nonnegative(),
  extraGuestRate: z.number().nonnegative().nullable().optional(),
  minNights: z.number().int().min(1).max(30).nullable().optional(),
  priority: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

const RateOverrideCreateSchema = RateOverrideBaseSchema.refine(
  (data) => data.endDate >= data.startDate,
  {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  },
);

const RateOverrideUpdateSchema = RateOverrideBaseSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided' },
);

const MealPlanCreateSchema = z.object({
  code: MealPlanCodeSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  applicableTier: ApplicableTierSchema.default('BOTH'),
  pricePerAdultPerNightUsd: z.number().nonnegative(),
  pricePerAdultPerNightLkr: z.number().nonnegative(),
  childDiscountPct: z.number().min(0).max(100).default(50),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().nonnegative().default(0),
});

const MealPlanUpdateSchema = MealPlanCreateSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided' },
);

const ExtraServiceCreateSchema = z.object({
  slug: SlugSchema,
  name: z.string().trim().min(1).max(120),
  category: z.enum(['ACTIVITY', 'TRANSPORT', 'ROOM_EXTRA']),
  description: z.string().trim().min(1),
  pricingMode: z.enum([
    'PER_STAY',
    'PER_NIGHT',
    'PER_GUEST',
    'PER_GUEST_PER_NIGHT',
  ]),
  priceUsd: z.number().nonnegative(),
  priceLkr: z.number().nonnegative(),
  applyServiceCharge: z.boolean().default(false),
  requiresNotes: z.boolean().default(false),
  supportsReturnOption: z.boolean().default(false),
  imageId: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().nonnegative().default(0),
});

const ExtraServiceUpdateSchema = ExtraServiceCreateSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided' },
);

const PromoCodeValueSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .transform((value) => value.toUpperCase())
  .refine(
    (value) => /^[A-Z0-9_-]+$/.test(value),
    'Promo code must be alphanumeric (hyphens and underscores allowed)',
  );

const PromoCodeBaseSchema = z.object({
  code: PromoCodeValueSchema,
  description: z.string().trim().min(1).max(300),
  discountType: z.enum(['PERCENT', 'FIXED_USD', 'FIXED_LKR']),
  discountValue: z.number().positive(),
  applicableTier: ApplicableTierSchema.default('BOTH'),
  validFrom: IsoDateField,
  validTo: IsoDateField,
  minNights: z.number().int().min(1).max(30).nullable().optional(),
  maxUses: z.number().int().min(1).nullable().optional(),
  isActive: z.boolean().default(true),
});

const PromoCodeUpdateSchema = PromoCodeBaseSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided' },
);

function assertPromoConstraints(
  discountType: 'PERCENT' | 'FIXED_USD' | 'FIXED_LKR',
  discountValue: number,
  validFrom: string,
  validTo: string,
): void {
  if (validTo < validFrom) {
    throw new BadRequestException('validTo must be on or after validFrom');
  }
  if (discountValue <= 0) {
    throw new BadRequestException('discountValue must be greater than 0');
  }
  if (discountType === 'PERCENT' && discountValue > 100) {
    throw new BadRequestException(
      'Percentage discountValue cannot exceed 100',
    );
  }
}

function serializeRateOverride<
  T extends {
    startDate: Date | string;
    endDate: Date | string;
    nightlyRate: Prisma.Decimal | number | string;
    extraGuestRate: Prisma.Decimal | number | string | null;
  },
>(item: T) {
  return {
    ...item,
    startDate: toIsoDateString(item.startDate),
    endDate: toIsoDateString(item.endDate),
    nightlyRate: Number(item.nightlyRate),
    extraGuestRate:
      item.extraGuestRate !== null && item.extraGuestRate !== undefined
        ? Number(item.extraGuestRate)
        : null,
  };
}

function serializeExtraService<
  T extends {
    priceUsd: Prisma.Decimal | number | string;
    priceLkr: Prisma.Decimal | number | string;
  },
>(item: T) {
  return {
    ...item,
    priceUsd: Number(item.priceUsd),
    priceLkr: Number(item.priceLkr),
  };
}

function serializePromoCode<
  T extends {
    validFrom: Date | string;
    validTo: Date | string;
    discountValue: Prisma.Decimal | number | string;
  },
>(item: T) {
  return {
    ...item,
    validFrom: toIsoDateString(item.validFrom),
    validTo: toIsoDateString(item.validTo),
    discountValue: Number(item.discountValue),
  };
}

@Injectable()
export class PricingConfigService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(RevalidateService) private readonly revalidate: RevalidateService,
  ) {}

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const category = await this.prisma.roomCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException(
        `Referenced room category not found: ${categoryId}`,
      );
    }
  }

  // ============================================================================
  // Public Pricing Config
  // ============================================================================

  async getPublicPricingConfig() {
    const [mealPlans, extraServices] = await Promise.all([
      this.prisma.mealPlan.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.extraService.findMany({
        where: { isActive: true },
        include: { image: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    return {
      mealPlans: mealPlans.map((plan) =>
        serializeMealPlan(plan as unknown as MealPlanLike),
      ),
      extraServices: extraServices.map((extra) => serializeExtraService(extra)),
    };
  }

  // ============================================================================
  // Admin Rate Overrides
  // ============================================================================

  async listRateOverrides() {
    const items = await this.prisma.rateOverride.findMany({
      include: {
        category: {
          select: { id: true, slug: true, name: true },
        },
      },
      orderBy: [
        { categoryId: 'asc' },
        { priority: 'desc' },
        { startDate: 'asc' },
      ],
    });
    return items.map((item) => serializeRateOverride(item));
  }

  async createRateOverride(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RateOverrideCreateSchema, input);
    await this.assertCategoryExists(parsed.categoryId);

    const created = await this.prisma.rateOverride.create({
      data: {
        categoryId: parsed.categoryId,
        name: parsed.name,
        startDate: toUtcCalendarDate(parsed.startDate),
        endDate: toUtcCalendarDate(parsed.endDate),
        tier: parsed.tier,
        nightlyRate: parsed.nightlyRate,
        extraGuestRate: parsed.extraGuestRate ?? null,
        minNights: parsed.minNights ?? null,
        priority: parsed.priority,
        isActive: parsed.isActive,
      },
      include: {
        category: {
          select: { id: true, slug: true, name: true },
        },
      },
    });

    const serialized = serializeRateOverride(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'RATE_OVERRIDE_CREATED',
      entityType: 'RateOverride',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
    return serialized;
  }

  async updateRateOverride(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RateOverrideUpdateSchema, input);
    const existing = await this.prisma.rateOverride.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Rate override not found');
    }

    if (parsed.categoryId !== undefined) {
      await this.assertCategoryExists(parsed.categoryId);
    }

    const nextStart = parsed.startDate ?? toIsoDateString(existing.startDate);
    const nextEnd = parsed.endDate ?? toIsoDateString(existing.endDate);
    if (nextEnd < nextStart) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    const data: Prisma.RateOverrideUncheckedUpdateInput = {};
    if (parsed.categoryId !== undefined) data.categoryId = parsed.categoryId;
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.startDate !== undefined)
      data.startDate = toUtcCalendarDate(parsed.startDate);
    if (parsed.endDate !== undefined)
      data.endDate = toUtcCalendarDate(parsed.endDate);
    if (parsed.tier !== undefined) data.tier = parsed.tier;
    if (parsed.nightlyRate !== undefined) data.nightlyRate = parsed.nightlyRate;
    if (parsed.extraGuestRate !== undefined)
      data.extraGuestRate = parsed.extraGuestRate;
    if (parsed.minNights !== undefined) data.minNights = parsed.minNights;
    if (parsed.priority !== undefined) data.priority = parsed.priority;
    if (parsed.isActive !== undefined) data.isActive = parsed.isActive;

    const updated = await this.prisma.rateOverride.update({
      where: { id },
      data,
      include: {
        category: {
          select: { id: true, slug: true, name: true },
        },
      },
    });

    const serialized = serializeRateOverride(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'RATE_OVERRIDE_UPDATED',
      entityType: 'RateOverride',
      entityId: id,
      before: serializeRateOverride(existing),
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
    return serialized;
  }

  async deleteRateOverride(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.rateOverride.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Rate override not found');
    }

    await this.prisma.rateOverride.delete({ where: { id } });

    await this.auditLog.record({
      userId: actorId,
      action: 'RATE_OVERRIDE_DELETED',
      entityType: 'RateOverride',
      entityId: id,
      before: serializeRateOverride(existing),
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
  }

  // ============================================================================
  // Admin Meal Plans
  // ============================================================================

  async listMealPlans() {
    const items = await this.prisma.mealPlan.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return items.map((item) =>
      serializeMealPlan(item as unknown as MealPlanLike),
    );
  }

  async createMealPlan(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(MealPlanCreateSchema, input);

    let created;
    try {
      created = await this.prisma.mealPlan.create({
        data: parsed,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'A meal plan with this code already exists',
        );
      }
      throw error;
    }

    const serialized = serializeMealPlan(created as unknown as MealPlanLike);
    await this.auditLog.record({
      userId: actorId,
      action: 'MEAL_PLAN_CREATED',
      entityType: 'MealPlan',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'meal-plans']);
    return serialized;
  }

  async updateMealPlan(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(MealPlanUpdateSchema, input);
    const existing = await this.prisma.mealPlan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Meal plan not found');
    }

    let updated;
    try {
      updated = await this.prisma.mealPlan.update({
        where: { id },
        data: parsed,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'A meal plan with this code already exists',
        );
      }
      throw error;
    }

    const serialized = serializeMealPlan(updated as unknown as MealPlanLike);
    await this.auditLog.record({
      userId: actorId,
      action: 'MEAL_PLAN_UPDATED',
      entityType: 'MealPlan',
      entityId: id,
      before: serializeMealPlan(existing as unknown as MealPlanLike),
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'meal-plans']);
    return serialized;
  }

  async deleteMealPlan(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.mealPlan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Meal plan not found');
    }

    try {
      await this.prisma.mealPlan.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException(
          'Cannot delete meal plan referenced by existing records',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'MEAL_PLAN_DELETED',
      entityType: 'MealPlan',
      entityId: id,
      before: serializeMealPlan(existing as unknown as MealPlanLike),
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'meal-plans']);
  }

  // ============================================================================
  // Admin Extra Services
  // ============================================================================

  async listExtras() {
    const items = await this.prisma.extraService.findMany({
      include: { image: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return items.map((item) => serializeExtraService(item));
  }

  async createExtra(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = parseOrThrow(ExtraServiceCreateSchema, input);
    await assertMediaAssetsExist(this.prisma, [parsed.imageId]);

    let created;
    try {
      created = await this.prisma.extraService.create({
        data: {
          ...parsed,
          imageId: parsed.imageId ?? null,
        },
        include: { image: true },
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'An extra service with this slug already exists',
        );
      }
      throw error;
    }

    const serialized = serializeExtraService(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'EXTRA_SERVICE_CREATED',
      entityType: 'ExtraService',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'extras']);
    return serialized;
  }

  async updateExtra(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(ExtraServiceUpdateSchema, input);
    const existing = await this.prisma.extraService.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Extra service not found');
    }

    await assertMediaAssetsExist(this.prisma, [parsed.imageId]);

    let updated;
    try {
      updated = await this.prisma.extraService.update({
        where: { id },
        data: parsed,
        include: { image: true },
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'An extra service with this slug already exists',
        );
      }
      throw error;
    }

    const serialized = serializeExtraService(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'EXTRA_SERVICE_UPDATED',
      entityType: 'ExtraService',
      entityId: id,
      before: serializeExtraService(existing),
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'extras']);
    return serialized;
  }

  async deleteExtra(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.extraService.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Extra service not found');
    }

    const bookingExtraCount = await this.prisma.bookingExtra.count({
      where: { extraServiceId: id },
    });
    if (bookingExtraCount > 0) {
      throw new ConflictException(
        'Cannot delete extra service referenced by existing bookings',
      );
    }

    try {
      await this.prisma.extraService.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException(
          'Cannot delete extra service referenced by existing bookings',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'EXTRA_SERVICE_DELETED',
      entityType: 'ExtraService',
      entityId: id,
      before: serializeExtraService(existing),
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing', 'extras']);
  }

  // ============================================================================
  // Admin Promo Codes
  // ============================================================================

  async listPromoCodes() {
    const items = await this.prisma.promoCode.findMany({
      orderBy: [{ createdAt: 'desc' }],
    });
    return items.map((item) => serializePromoCode(item));
  }

  async createPromoCode(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(PromoCodeBaseSchema, input);
    assertPromoConstraints(
      parsed.discountType,
      parsed.discountValue,
      parsed.validFrom,
      parsed.validTo,
    );

    let created;
    try {
      created = await this.prisma.promoCode.create({
        data: {
          code: parsed.code,
          description: parsed.description,
          discountType: parsed.discountType,
          discountValue: parsed.discountValue,
          applicableTier: parsed.applicableTier,
          validFrom: toUtcCalendarDate(parsed.validFrom),
          validTo: toUtcCalendarDate(parsed.validTo),
          minNights: parsed.minNights ?? null,
          maxUses: parsed.maxUses ?? null,
          isActive: parsed.isActive,
        },
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException('A promo code with this code already exists');
      }
      throw error;
    }

    const serialized = serializePromoCode(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'PROMO_CODE_CREATED',
      entityType: 'PromoCode',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
    return serialized;
  }

  async updatePromoCode(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(PromoCodeUpdateSchema, input);
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Promo code not found');
    }

    const nextDiscountType = parsed.discountType ?? existing.discountType;
    const nextDiscountValue =
      parsed.discountValue ?? Number(existing.discountValue);
    const nextValidFrom =
      parsed.validFrom ?? toIsoDateString(existing.validFrom);
    const nextValidTo = parsed.validTo ?? toIsoDateString(existing.validTo);

    assertPromoConstraints(
      nextDiscountType,
      nextDiscountValue,
      nextValidFrom,
      nextValidTo,
    );

    const data: Prisma.PromoCodeUncheckedUpdateInput = {};
    if (parsed.code !== undefined) data.code = parsed.code;
    if (parsed.description !== undefined) data.description = parsed.description;
    if (parsed.discountType !== undefined)
      data.discountType = parsed.discountType;
    if (parsed.discountValue !== undefined)
      data.discountValue = parsed.discountValue;
    if (parsed.applicableTier !== undefined)
      data.applicableTier = parsed.applicableTier;
    if (parsed.validFrom !== undefined)
      data.validFrom = toUtcCalendarDate(parsed.validFrom);
    if (parsed.validTo !== undefined)
      data.validTo = toUtcCalendarDate(parsed.validTo);
    if (parsed.minNights !== undefined) data.minNights = parsed.minNights;
    if (parsed.maxUses !== undefined) data.maxUses = parsed.maxUses;
    if (parsed.isActive !== undefined) data.isActive = parsed.isActive;

    let updated;
    try {
      updated = await this.prisma.promoCode.update({
        where: { id },
        data,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException('A promo code with this code already exists');
      }
      throw error;
    }

    const serialized = serializePromoCode(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'PROMO_CODE_UPDATED',
      entityType: 'PromoCode',
      entityId: id,
      before: serializePromoCode(existing),
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
    return serialized;
  }

  async deletePromoCode(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Promo code not found');
    }

    try {
      await this.prisma.promoCode.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException(
          'Cannot delete promo code referenced by existing bookings',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'PROMO_CODE_DELETED',
      entityType: 'PromoCode',
      entityId: id,
      before: serializePromoCode(existing),
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', 'pricing']);
  }
}
