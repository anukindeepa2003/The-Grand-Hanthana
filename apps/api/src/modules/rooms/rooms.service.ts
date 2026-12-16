import { randomBytes } from 'node:crypto';
import {
  AmenityItemSchema,
  RoomCategoryInputSchema,
  RoomUnitInputSchema,
} from '@hanthana/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RevalidateService } from '../../common/revalidate/revalidate.service';

export function parseOrThrow<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const flattened = parsed.error.flatten();
    throw new BadRequestException({
      message: flattened.formErrors[0] ?? 'Validation failed',
      errors: flattened.fieldErrors,
      ...(flattened.formErrors.length > 0
        ? { formErrors: flattened.formErrors }
        : {}),
    });
  }
  return parsed.data as z.output<S>;
}

export function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

export function toUtcCalendarDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function toIsoDateString(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

export async function assertMediaAssetsExist(
  prisma: PrismaService,
  ids: Array<string | null | undefined>,
): Promise<void> {
  const uniqueIds = Array.from(
    new Set(
      ids.filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0,
      ),
    ),
  );
  if (uniqueIds.length === 0) {
    return;
  }
  if (uniqueIds.length === 1) {
    const found = await prisma.mediaAsset.findUnique({
      where: { id: uniqueIds[0] },
      select: { id: true },
    });
    if (!found) {
      throw new BadRequestException(
        `Referenced media asset not found: ${uniqueIds[0]}`,
      );
    }
    return;
  }

  const foundRows = await prisma.mediaAsset.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true },
  });
  const foundSet = new Set(foundRows.map((row) => row.id));
  const missing = uniqueIds.find((id) => !foundSet.has(id));
  if (missing) {
    throw new BadRequestException(`Referenced media asset not found: ${missing}`);
  }
}

export interface MealPlanLike {
  id: string;
  code: string;
  name: string;
  description: string;
  applicableTier: string;
  pricePerAdultPerNightUsd: Prisma.Decimal | number | string;
  pricePerAdultPerNightLkr: Prisma.Decimal | number | string;
  childDiscountPct: Prisma.Decimal | number | string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export type SerializedMealPlan<T extends MealPlanLike = MealPlanLike> = Omit<
  T,
  'pricePerAdultPerNightUsd' | 'pricePerAdultPerNightLkr' | 'childDiscountPct'
> & {
  pricePerAdultPerNightUsd: number;
  pricePerAdultPerNightLkr: number;
  childDiscountPct: number;
};

export function serializeMealPlan<T extends MealPlanLike>(
  plan: T,
): SerializedMealPlan<T> {
  return {
    ...plan,
    pricePerAdultPerNightUsd: Number(plan.pricePerAdultPerNightUsd),
    pricePerAdultPerNightLkr: Number(plan.pricePerAdultPerNightLkr),
    childDiscountPct: Number(plan.childDiscountPct),
  };
}

const RoomCategoryContentUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    badgeLabel: z.string().trim().min(1).max(40).optional(),
    shortDescription: z.string().trim().min(1).max(400).optional(),
    fullDescription: z.string().trim().min(1).optional(),
    sizeSqm: z.number().int().positive().optional(),
    bedConfig: z.string().trim().min(1).max(120).optional(),
    viewLabel: z.string().trim().min(1).max(120).optional(),
    amenitiesJson: z.array(AmenityItemSchema).optional(),
    includedPerksJson: z.array(z.string().trim().min(1)).optional(),
    featuredImageId: z.string().min(1).nullable().optional(),
    galleryImageIds: z.array(z.string().min(1)).optional(),
    sortOrder: z.number().int().nonnegative().optional(),
    isPublished: z.boolean().optional(),
    metaTitle: z.string().trim().max(160).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one content field must be provided',
  });

const RoomCategoryRatesUpdateSchema = z
  .object({
    intlBaseRateUsd: z.number().nonnegative().optional(),
    intlBaseGuests: z.number().int().min(1).max(20).optional(),
    intlMaxGuests: z.number().int().min(1).max(20).optional(),
    intlExtraGuestRateUsd: z.number().nonnegative().optional(),
    intlDefaultMealPlanId: z.string().min(1).nullable().optional(),
    localBaseRateLkr: z.number().nonnegative().optional(),
    localBaseGuests: z.number().int().min(1).max(20).optional(),
    localMaxGuests: z.number().int().min(1).max(20).optional(),
    localExtraGuestRateLkr: z.number().nonnegative().optional(),
    localDefaultMealPlanId: z.string().min(1).nullable().optional(),
    bookingComUrl: z
      .union([z.string().url(), z.literal('')])
      .nullable()
      .optional(),
    otaToggleEnabled: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one rate field must be provided',
  });

const RoomUnitUpdateSchema = z
  .object({
    unitCode: z.string().trim().min(1).max(40).optional(),
    displayName: z.string().trim().min(1).max(120).optional(),
    floorLabel: z.string().trim().max(60).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    isActive: z.boolean().optional(),
    directBookingPaused: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

type PublicRoomCategoryRow = Prisma.RoomCategoryGetPayload<{
  include: {
    featuredImage: true;
    intlDefaultMealPlan: true;
    localDefaultMealPlan: true;
    units: { select: { id: true } };
  };
}>;

type AdminRoomCategoryRow = Prisma.RoomCategoryGetPayload<{
  include: {
    featuredImage: true;
    intlDefaultMealPlan: true;
    localDefaultMealPlan: true;
    units: {
      include: {
        exportFeeds: true;
        importFeeds: true;
      };
    };
  };
}>;

@Injectable()
export class RoomsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(RevalidateService) private readonly revalidate: RevalidateService,
  ) {}

  private async assertMealPlansExist(
    ids: Array<string | null | undefined>,
  ): Promise<void> {
    const uniqueIds = Array.from(
      new Set(
        ids.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0,
        ),
      ),
    );
    if (uniqueIds.length === 0) {
      return;
    }

    if (uniqueIds.length === 1) {
      const found = await this.prisma.mealPlan.findUnique({
        where: { id: uniqueIds[0] },
        select: { id: true },
      });
      if (!found) {
        throw new BadRequestException(
          `Referenced meal plan not found: ${uniqueIds[0]}`,
        );
      }
      return;
    }

    const foundRows = await this.prisma.mealPlan.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    const foundSet = new Set(foundRows.map((row) => row.id));
    const missing = uniqueIds.find((id) => !foundSet.has(id));
    if (missing) {
      throw new BadRequestException(`Referenced meal plan not found: ${missing}`);
    }
  }

  private async loadGalleryMap(
    categories: Array<{ galleryImageIds: string[] }>,
  ): Promise<Map<string, unknown>> {
    const allIds = Array.from(
      new Set(categories.flatMap((item) => item.galleryImageIds ?? [])),
    );
    if (allIds.length === 0) {
      return new Map();
    }
    const assets = await this.prisma.mediaAsset.findMany({
      where: { id: { in: allIds } },
    });
    return new Map(assets.map((asset) => [asset.id, asset]));
  }

  private serializeCategoryFields(
    category: PublicRoomCategoryRow | AdminRoomCategoryRow,
    galleryById: Map<string, unknown>,
  ) {
    const {
      units: _units,
      intlBaseRateUsd,
      intlExtraGuestRateUsd,
      localBaseRateLkr,
      localExtraGuestRateLkr,
      intlDefaultMealPlan,
      localDefaultMealPlan,
      ...rest
    } = category;

    return {
      ...rest,
      intlBaseRateUsd: Number(intlBaseRateUsd),
      intlExtraGuestRateUsd: Number(intlExtraGuestRateUsd),
      localBaseRateLkr: Number(localBaseRateLkr),
      localExtraGuestRateLkr: Number(localExtraGuestRateLkr),
      intlDefaultMealPlan: intlDefaultMealPlan
        ? serializeMealPlan(intlDefaultMealPlan)
        : null,
      localDefaultMealPlan: localDefaultMealPlan
        ? serializeMealPlan(localDefaultMealPlan)
        : null,
      galleryImages: (category.galleryImageIds ?? [])
        .map((id) => galleryById.get(id))
        .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset)),
    };
  }

  private serializePublicCategory(
    category: PublicRoomCategoryRow,
    galleryById: Map<string, unknown>,
  ) {
    return {
      ...this.serializeCategoryFields(category, galleryById),
      activeUnitCount: category.units.length,
    };
  }

  private serializeAdminCategory(
    category: AdminRoomCategoryRow,
    galleryById: Map<string, unknown>,
  ) {
    const serializedUnits = category.units.map((unit) => {
      const { exportFeeds, importFeeds, ...unitRest } = unit;
      return {
        ...unitRest,
        icalExportFeeds: (exportFeeds ?? []).map((feed) => ({
          id: feed.id,
          channelLabel: feed.channelLabel,
          exportToken: feed.exportToken,
          excludeImportFeedId: feed.excludeImportFeedId,
          includeOtherOtaBlocks: feed.includeOtherOtaBlocks,
          isActive: feed.isActive,
          lastPolledAt: feed.lastPolledAt,
        })),
        icalImportFeeds: (importFeeds ?? []).map((feed) => ({
          id: feed.id,
          channelName: feed.channelName,
          label: feed.label,
          feedUrl: feed.feedUrl,
          isActive: feed.isActive,
          lastSyncedAt: feed.lastSyncedAt,
          lastSyncStatus: feed.lastSyncStatus,
          consecutiveFailures: feed.consecutiveFailures,
        })),
      };
    });

    return {
      ...this.serializeCategoryFields(category, galleryById),
      activeUnitCount: serializedUnits.filter((u) => u.isActive).length,
      units: serializedUnits,
    };
  }

  private get adminCategoryInclude() {
    return {
      featuredImage: true,
      intlDefaultMealPlan: true,
      localDefaultMealPlan: true,
      units: {
        orderBy: [{ unitCode: 'asc' as const }],
        include: {
          exportFeeds: {
            orderBy: { createdAt: 'asc' as const },
          },
          importFeeds: {
            orderBy: { createdAt: 'asc' as const },
          },
        },
      },
    };
  }

  // ============================================================================
  // Public Endpoints
  // ============================================================================

  async listPublicRooms() {
    const categories = await this.prisma.roomCategory.findMany({
      where: { isPublished: true },
      include: {
        featuredImage: true,
        intlDefaultMealPlan: true,
        localDefaultMealPlan: true,
        units: {
          where: { isActive: true },
          select: { id: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const galleryById = await this.loadGalleryMap(categories);
    return categories.map((cat) =>
      this.serializePublicCategory(cat, galleryById),
    );
  }

  async getPublicRoomBySlug(slug: string) {
    const category = await this.prisma.roomCategory.findUnique({
      where: { slug },
      include: {
        featuredImage: true,
        intlDefaultMealPlan: true,
        localDefaultMealPlan: true,
        units: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    if (!category || !category.isPublished) {
      throw new NotFoundException('Room category not found');
    }

    const related = await this.prisma.roomCategory.findMany({
      where: {
        isPublished: true,
        id: { not: category.id },
      },
      include: {
        featuredImage: true,
        intlDefaultMealPlan: true,
        localDefaultMealPlan: true,
        units: {
          where: { isActive: true },
          select: { id: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const galleryById = await this.loadGalleryMap([category, ...related]);
    return {
      room: this.serializePublicCategory(category, galleryById),
      relatedRooms: related.map((cat) =>
        this.serializePublicCategory(cat, galleryById),
      ),
    };
  }

  // ============================================================================
  // Admin Room Categories & Units
  // ============================================================================

  async listAdminRooms() {
    const categories = await this.prisma.roomCategory.findMany({
      include: this.adminCategoryInclude,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const galleryById = await this.loadGalleryMap(categories);
    return categories.map((cat) =>
      this.serializeAdminCategory(cat, galleryById),
    );
  }

  async createCategory(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RoomCategoryInputSchema, input);
    await Promise.all([
      assertMediaAssetsExist(this.prisma, [
        parsed.featuredImageId,
        ...parsed.galleryImageIds,
      ]),
      this.assertMealPlansExist([
        parsed.intlDefaultMealPlanId,
        parsed.localDefaultMealPlanId,
      ]),
    ]);

    const normalizedBookingUrl =
      parsed.bookingComUrl === '' ? null : parsed.bookingComUrl ?? null;

    let created;
    try {
      created = await this.prisma.roomCategory.create({
        data: {
          slug: parsed.slug,
          name: parsed.name,
          badgeLabel: parsed.badgeLabel,
          shortDescription: parsed.shortDescription,
          fullDescription: parsed.fullDescription,
          sizeSqm: parsed.sizeSqm,
          bedConfig: parsed.bedConfig,
          viewLabel: parsed.viewLabel,
          amenitiesJson: parsed.amenitiesJson as Prisma.InputJsonValue,
          includedPerksJson: parsed.includedPerksJson as Prisma.InputJsonValue,
          intlBaseRateUsd: parsed.intlBaseRateUsd,
          intlBaseGuests: parsed.intlBaseGuests,
          intlMaxGuests: parsed.intlMaxGuests,
          intlExtraGuestRateUsd: parsed.intlExtraGuestRateUsd,
          intlDefaultMealPlanId: parsed.intlDefaultMealPlanId ?? null,
          localBaseRateLkr: parsed.localBaseRateLkr,
          localBaseGuests: parsed.localBaseGuests,
          localMaxGuests: parsed.localMaxGuests,
          localExtraGuestRateLkr: parsed.localExtraGuestRateLkr,
          localDefaultMealPlanId: parsed.localDefaultMealPlanId ?? null,
          bookingComUrl: normalizedBookingUrl,
          otaToggleEnabled: parsed.otaToggleEnabled,
          featuredImageId: parsed.featuredImageId ?? null,
          galleryImageIds: parsed.galleryImageIds,
          sortOrder: parsed.sortOrder,
          isPublished: parsed.isPublished,
          metaTitle: parsed.metaTitle ?? null,
          metaDescription: parsed.metaDescription ?? null,
        },
        include: this.adminCategoryInclude,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'A room category with this slug already exists',
        );
      }
      throw error;
    }

    const galleryById = await this.loadGalleryMap([created]);
    const serialized = this.serializeAdminCategory(created, galleryById);

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_CATEGORY_CREATED',
      entityType: 'RoomCategory',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms']);
    return serialized;
  }

  async updateContent(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RoomCategoryContentUpdateSchema, input);
    const existing = await this.prisma.roomCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Room category not found');
    }

    await assertMediaAssetsExist(this.prisma, [
      parsed.featuredImageId,
      ...(parsed.galleryImageIds ?? []),
    ]);

    const data: Prisma.RoomCategoryUncheckedUpdateInput = {};
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.badgeLabel !== undefined) data.badgeLabel = parsed.badgeLabel;
    if (parsed.shortDescription !== undefined)
      data.shortDescription = parsed.shortDescription;
    if (parsed.fullDescription !== undefined)
      data.fullDescription = parsed.fullDescription;
    if (parsed.sizeSqm !== undefined) data.sizeSqm = parsed.sizeSqm;
    if (parsed.bedConfig !== undefined) data.bedConfig = parsed.bedConfig;
    if (parsed.viewLabel !== undefined) data.viewLabel = parsed.viewLabel;
    if (parsed.amenitiesJson !== undefined)
      data.amenitiesJson = parsed.amenitiesJson as Prisma.InputJsonValue;
    if (parsed.includedPerksJson !== undefined)
      data.includedPerksJson = parsed.includedPerksJson as Prisma.InputJsonValue;
    if (parsed.featuredImageId !== undefined)
      data.featuredImageId = parsed.featuredImageId;
    if (parsed.galleryImageIds !== undefined)
      data.galleryImageIds = parsed.galleryImageIds;
    if (parsed.sortOrder !== undefined) data.sortOrder = parsed.sortOrder;
    if (parsed.isPublished !== undefined) data.isPublished = parsed.isPublished;
    if (parsed.metaTitle !== undefined) data.metaTitle = parsed.metaTitle;
    if (parsed.metaDescription !== undefined)
      data.metaDescription = parsed.metaDescription;

    const updated = await this.prisma.roomCategory.update({
      where: { id },
      data,
      include: this.adminCategoryInclude,
    });

    const galleryById = await this.loadGalleryMap([updated]);
    const serialized = this.serializeAdminCategory(updated, galleryById);

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_CATEGORY_CONTENT_UPDATED',
      entityType: 'RoomCategory',
      entityId: id,
      before: existing,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', `room:${updated.slug}`]);
    return serialized;
  }

  async updateRates(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RoomCategoryRatesUpdateSchema, input);
    const existing = await this.prisma.roomCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Room category not found');
    }

    const nextIntlBaseGuests = parsed.intlBaseGuests ?? existing.intlBaseGuests;
    const nextIntlMaxGuests = parsed.intlMaxGuests ?? existing.intlMaxGuests;
    if (nextIntlMaxGuests < nextIntlBaseGuests) {
      throw new BadRequestException(
        'intlMaxGuests must be greater than or equal to intlBaseGuests',
      );
    }

    const nextLocalBaseGuests =
      parsed.localBaseGuests ?? existing.localBaseGuests;
    const nextLocalMaxGuests = parsed.localMaxGuests ?? existing.localMaxGuests;
    if (nextLocalMaxGuests < nextLocalBaseGuests) {
      throw new BadRequestException(
        'localMaxGuests must be greater than or equal to localBaseGuests',
      );
    }

    await this.assertMealPlansExist([
      parsed.intlDefaultMealPlanId,
      parsed.localDefaultMealPlanId,
    ]);

    const data: Prisma.RoomCategoryUncheckedUpdateInput = {};
    if (parsed.intlBaseRateUsd !== undefined)
      data.intlBaseRateUsd = parsed.intlBaseRateUsd;
    if (parsed.intlBaseGuests !== undefined)
      data.intlBaseGuests = parsed.intlBaseGuests;
    if (parsed.intlMaxGuests !== undefined)
      data.intlMaxGuests = parsed.intlMaxGuests;
    if (parsed.intlExtraGuestRateUsd !== undefined)
      data.intlExtraGuestRateUsd = parsed.intlExtraGuestRateUsd;
    if (parsed.intlDefaultMealPlanId !== undefined)
      data.intlDefaultMealPlanId = parsed.intlDefaultMealPlanId;
    if (parsed.localBaseRateLkr !== undefined)
      data.localBaseRateLkr = parsed.localBaseRateLkr;
    if (parsed.localBaseGuests !== undefined)
      data.localBaseGuests = parsed.localBaseGuests;
    if (parsed.localMaxGuests !== undefined)
      data.localMaxGuests = parsed.localMaxGuests;
    if (parsed.localExtraGuestRateLkr !== undefined)
      data.localExtraGuestRateLkr = parsed.localExtraGuestRateLkr;
    if (parsed.localDefaultMealPlanId !== undefined)
      data.localDefaultMealPlanId = parsed.localDefaultMealPlanId;
    if (parsed.bookingComUrl !== undefined)
      data.bookingComUrl =
        parsed.bookingComUrl === '' ? null : parsed.bookingComUrl;
    if (parsed.otaToggleEnabled !== undefined)
      data.otaToggleEnabled = parsed.otaToggleEnabled;

    const updated = await this.prisma.roomCategory.update({
      where: { id },
      data,
      include: this.adminCategoryInclude,
    });

    const galleryById = await this.loadGalleryMap([updated]);
    const serialized = this.serializeAdminCategory(updated, galleryById);

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_CATEGORY_RATES_UPDATED',
      entityType: 'RoomCategory',
      entityId: id,
      before: existing,
      after: serialized,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', `room:${updated.slug}`]);
    return serialized;
  }

  async deleteCategory(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.roomCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Room category not found');
    }

    const allocationCount = await this.prisma.bookingRoomAllocation.count({
      where: { roomCategoryId: id },
    });
    if (allocationCount > 0) {
      throw new ConflictException(
        'Cannot delete room category with existing booking allocations',
      );
    }

    try {
      await this.prisma.roomCategory.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException(
          'Cannot delete room category referenced by existing records',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_CATEGORY_DELETED',
      entityType: 'RoomCategory',
      entityId: id,
      before: existing,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms', `room:${existing.slug}`]);
  }

  async createUnit(
    categoryId: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RoomUnitInputSchema, input);
    const category = await this.prisma.roomCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, slug: true },
    });
    if (!category) {
      throw new NotFoundException('Room category not found');
    }

    const exportToken = randomBytes(32).toString('hex');

    let result;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const unit = await tx.roomUnit.create({
          data: {
            categoryId,
            unitCode: parsed.unitCode,
            displayName: parsed.displayName,
            floorLabel: parsed.floorLabel ?? null,
            notes: parsed.notes ?? null,
            isActive: parsed.isActive,
            directBookingPaused: parsed.directBookingPaused,
          },
        });

        const defaultExportFeed = await tx.icalExportFeed.create({
          data: {
            roomUnitId: unit.id,
            channelLabel: 'Default',
            exportToken,
            includeOtherOtaBlocks: true,
            isActive: true,
          },
        });

        return { unit, defaultExportFeed };
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'A room unit with this unitCode already exists',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_UNIT_CREATED',
      entityType: 'RoomUnit',
      entityId: result.unit.id,
      after: {
        ...result.unit,
        defaultExportFeedId: result.defaultExportFeed.id,
      },
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms']);
    return result;
  }

  async updateUnit(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(RoomUnitUpdateSchema, input);
    const existing = await this.prisma.roomUnit.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Room unit not found');
    }

    let updated;
    try {
      updated = await this.prisma.roomUnit.update({
        where: { id },
        data: parsed,
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'A room unit with this unitCode already exists',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_UNIT_UPDATED',
      entityType: 'RoomUnit',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms']);
    return updated;
  }

  async deleteUnit(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.roomUnit.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Room unit not found');
    }

    const allocationCount = await this.prisma.bookingRoomAllocation.count({
      where: { roomUnitId: id },
    });
    if (allocationCount > 0) {
      throw new ConflictException(
        'Cannot delete room unit with existing booking allocations',
      );
    }

    try {
      await this.prisma.roomUnit.delete({ where: { id } });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003')) {
        throw new ConflictException(
          'Cannot delete room unit referenced by existing records',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_UNIT_DELETED',
      entityType: 'RoomUnit',
      entityId: id,
      before: existing,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['rooms']);
  }
}
