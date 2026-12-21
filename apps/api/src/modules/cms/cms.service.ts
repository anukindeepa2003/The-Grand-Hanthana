import {
  CmsSectionSchemas,
  type CmsSectionKey,
  DEFAULT_THEME_TOKENS,
  SiteSettingUpdateSchema,
  type ThemeTokens,
  ThemeTokensSchema,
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
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RevalidateService } from '../../common/revalidate/revalidate.service';

export const GalleryCategorySchema = z.enum([
  'PROPERTY',
  'ROOMS',
  'DINING',
  'SURROUNDINGS',
]);

export const FaqPageScopeSchema = z.enum(['HOME', 'BOOKING', 'CONTACT']);

const UpdateCmsPageSchema = z
  .object({
    metaTitle: z.string().trim().min(1).max(160).optional(),
    metaDescription: z.string().trim().min(1).max(320).optional(),
    ogImageId: z.string().trim().min(1).nullable().optional(),
  })
  .refine(
    (d) =>
      d.metaTitle !== undefined ||
      d.metaDescription !== undefined ||
      d.ogImageId !== undefined,
    { message: 'At least one field must be provided' },
  );

const SectionMetaSchema = z.object({
  isVisible: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

const SlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must be lowercase alphanumeric with hyphens',
  );

const ExperienceCreateSchema = z.object({
  slug: SlugSchema,
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(240).nullable().optional(),
  category: z.enum(['FACILITY', 'EXPERIENCE']),
  summary: z.string().trim().min(1).max(600),
  descriptionMarkdown: z.string().trim().min(1),
  durationLabel: z.string().trim().max(120).nullable().optional(),
  priceNote: z.string().trim().max(160).nullable().optional(),
  heroImageId: z.string().trim().min(1).nullable().optional(),
  galleryImageIds: z.array(z.string().trim().min(1)).default([]),
  sortOrder: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
  metaTitle: z.string().trim().max(160).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
});

const ExperienceUpdateSchema = z
  .object({
    slug: SlugSchema.optional(),
    title: z.string().trim().min(1).max(160).optional(),
    subtitle: z.string().trim().max(240).nullable().optional(),
    category: z.enum(['FACILITY', 'EXPERIENCE']).optional(),
    summary: z.string().trim().min(1).max(600).optional(),
    descriptionMarkdown: z.string().trim().min(1).optional(),
    durationLabel: z.string().trim().max(120).nullable().optional(),
    priceNote: z.string().trim().max(160).nullable().optional(),
    heroImageId: z.string().trim().min(1).nullable().optional(),
    galleryImageIds: z.array(z.string().trim().min(1)).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
    metaTitle: z.string().trim().max(160).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const AttractionCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  distanceKm: z.number().min(0).max(5000),
  driveTimeLabel: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1),
  imageId: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
});

const AttractionUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    distanceKm: z.number().min(0).max(5000).optional(),
    driveTimeLabel: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().min(1).optional(),
    imageId: z.string().trim().min(1).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const GalleryItemCreateSchema = z.object({
  mediaAssetId: z.string().trim().min(1),
  category: GalleryCategorySchema,
  caption: z.string().trim().max(300).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

const GalleryItemUpdateSchema = z
  .object({
    mediaAssetId: z.string().trim().min(1).optional(),
    category: GalleryCategorySchema.optional(),
    caption: z.string().trim().max(300).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isFeatured: z.boolean().optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const TestimonialCreateSchema = z.object({
  guestName: z.string().trim().min(1).max(120),
  originCountry: z.string().trim().min(1).max(120),
  sourceLabel: z.string().trim().min(1).max(120),
  roomLabel: z.string().trim().max(160).nullable().optional(),
  rating: z.number().int().min(1).max(5).default(5),
  quote: z.string().trim().min(1).max(2000),
  avatarMediaId: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
});

const TestimonialUpdateSchema = z
  .object({
    guestName: z.string().trim().min(1).max(120).optional(),
    originCountry: z.string().trim().min(1).max(120).optional(),
    sourceLabel: z.string().trim().min(1).max(120).optional(),
    roomLabel: z.string().trim().max(160).nullable().optional(),
    rating: z.number().int().min(1).max(5).optional(),
    quote: z.string().trim().min(1).max(2000).optional(),
    avatarMediaId: z.string().trim().min(1).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const FaqItemCreateSchema = z.object({
  pageScope: FaqPageScopeSchema,
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(4000),
  sortOrder: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
});

const FaqItemUpdateSchema = z
  .object({
    pageScope: FaqPageScopeSchema.optional(),
    question: z.string().trim().min(1).max(500).optional(),
    answer: z.string().trim().min(1).max(4000).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const ReorderSchema = z.union([
  z.object({
    orderedIds: z.array(z.string().trim().min(1)).min(1),
  }),
  z.object({
    items: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          sortOrder: z.number().int().min(0),
        }),
      )
      .min(1),
  }),
]);

type DbSiteSettingRow = Prisma.SiteSettingGetPayload<{
  include: { defaultOgImage: true };
}>;

const UPLOAD_URL_REGEX =
  /^\/uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:-(?:md|sm))?\.webp$/i;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class CmsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EncryptionService) private readonly encryption: EncryptionService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(RevalidateService) private readonly revalidate: RevalidateService,
  ) {}

  private parseOrThrow<S extends z.ZodTypeAny>(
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

  private resolveThemeTokens(raw: unknown): ThemeTokens {
    const direct = ThemeTokensSchema.safeParse(raw);
    if (direct.success) {
      return direct.data;
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const merged = ThemeTokensSchema.safeParse({
        ...DEFAULT_THEME_TOKENS,
        ...(raw as Record<string, unknown>),
      });
      if (merged.success) {
        return merged.data;
      }
    }
    return { ...DEFAULT_THEME_TOKENS };
  }

  private toPublicSiteSetting(setting: DbSiteSettingRow) {
    const {
      turnstileSecretEncrypted,
      latitude,
      longitude,
      usdToLkrRate,
      residentServiceChargePct,
      internationalServiceChargePct,
      childMealDiscountPct,
      extraChildBedRateUsd,
      extraChildBedRateLkr,
      ...rest
    } = setting;

    return {
      ...rest,
      latitude: Number(latitude),
      longitude: Number(longitude),
      usdToLkrRate: Number(usdToLkrRate),
      residentServiceChargePct: Number(residentServiceChargePct),
      internationalServiceChargePct: Number(internationalServiceChargePct),
      childMealDiscountPct: Number(childMealDiscountPct),
      extraChildBedRateUsd: Number(extraChildBedRateUsd),
      extraChildBedRateLkr: Number(extraChildBedRateLkr),
      themeTokensJson: this.resolveThemeTokens(setting.themeTokensJson),
      turnstileEnabled: Boolean(
        setting.turnstileSiteKey && turnstileSecretEncrypted,
      ),
    };
  }

  private toAdminSiteSetting(setting: DbSiteSettingRow) {
    const publicView = this.toPublicSiteSetting(setting);
    let turnstileSecretPreview: string | null = null;
    if (setting.turnstileSecretEncrypted) {
      try {
        const plain = this.encryption.decrypt(setting.turnstileSecretEncrypted);
        turnstileSecretPreview = this.encryption.maskSecret(plain);
      } catch {
        turnstileSecretPreview = '********';
      }
    }
    return {
      ...publicView,
      turnstileSecretConfigured: Boolean(setting.turnstileSecretEncrypted),
      turnstileSecretPreview,
    };
  }

  private async getSiteSettingOrThrow(): Promise<DbSiteSettingRow> {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
      include: { defaultOgImage: true },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }
    return setting;
  }

  private async assertMediaAssetsExist(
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
      const found = await this.prisma.mediaAsset.findUnique({
        where: { id: uniqueIds[0] },
        select: { id: true },
      });
      if (!found) {
        throw new BadRequestException(`Referenced media asset not found: ${uniqueIds[0]}`);
      }
      return;
    }

    const foundRows = await this.prisma.mediaAsset.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    const foundSet = new Set(foundRows.map((row) => row.id));
    const missing = uniqueIds.find((id) => !foundSet.has(id));
    if (missing) {
      throw new BadRequestException(`Referenced media asset not found: ${missing}`);
    }
  }

  private extractMediaIdsFromSections(
    sections: Array<{ contentJson: unknown }>,
  ): string[] {
    const ids = new Set<string>();
    const visit = (node: unknown, keyHint?: string): void => {
      if (typeof node === 'string') {
        const uploadMatch = node.match(UPLOAD_URL_REGEX);
        if (uploadMatch?.[1]) {
          ids.add(uploadMatch[1]);
          return;
        }
        if (
          keyHint &&
          /(?:ImageId|MediaId|mediaAssetId)$/i.test(keyHint) &&
          UUID_REGEX.test(node)
        ) {
          ids.add(node);
        }
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node) {
          visit(item);
        }
        return;
      }
      if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
          visit(value, key);
        }
      }
    };

    for (const section of sections) {
      visit(section.contentJson);
    }
    return Array.from(ids);
  }

  private async attachGalleryImages<
    T extends { galleryImageIds: string[] },
  >(items: T[]): Promise<Array<T & { galleryImages: unknown[] }>> {
    const allIds = Array.from(
      new Set(items.flatMap((item) => item.galleryImageIds ?? [])),
    );
    if (allIds.length === 0) {
      return items.map((item) => ({ ...item, galleryImages: [] }));
    }

    const assets = await this.prisma.mediaAsset.findMany({
      where: { id: { in: allIds } },
    });
    const byId = new Map(assets.map((asset) => [asset.id, asset]));

    return items.map((item) => ({
      ...item,
      galleryImages: (item.galleryImageIds ?? [])
        .map((id) => byId.get(id))
        .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset)),
    }));
  }

  private serializeAttraction<T extends { distanceKm: Prisma.Decimal | number | string }>(
    item: T,
  ) {
    return {
      ...item,
      distanceKm: Number(item.distanceKm),
    };
  }

  private parseReorderEntries(
    input: unknown,
  ): Array<{ id: string; sortOrder: number }> {
    const parsed = this.parseOrThrow(ReorderSchema, input);
    const entries =
      'orderedIds' in parsed
        ? parsed.orderedIds.map((id, index) => ({ id, sortOrder: index + 1 }))
        : parsed.items;

    const seen = new Set<string>();
    for (const entry of entries) {
      if (seen.has(entry.id)) {
        throw new BadRequestException(`Duplicate id in reorder payload: ${entry.id}`);
      }
      seen.add(entry.id);
    }
    return entries;
  }

  private async reorderEntities<T>(
    input: unknown,
    updateOne: (id: string, sortOrder: number) => Prisma.PrismaPromise<T>,
    auditMeta: {
      action: string;
      entityType: string;
      actorId?: string;
      ipAddress?: string;
    },
    tags: string[],
  ): Promise<T[]> {
    const entries = this.parseReorderEntries(input);

    let updated: T[];
    try {
      updated = await this.prisma.$transaction(
        entries.map((entry) => updateOne(entry.id, entry.sortOrder)),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`${auditMeta.entityType} not found during reorder`);
      }
      throw error;
    }

    await this.auditLog.record({
      userId: auditMeta.actorId,
      action: auditMeta.action,
      entityType: auditMeta.entityType,
      entityId: entries.map((e) => e.id).join(','),
      after: entries,
      ipAddress: auditMeta.ipAddress,
    });

    await this.revalidate.revalidateTags(tags);
    return updated;
  }

  private async deleteEntity<T>(
    id: string,
    ops: {
      notFoundMessage: string;
      findUnique: (id: string) => Promise<T | null>;
      deleteRecord: (id: string) => Promise<unknown>;
      action: string;
      entityType: string;
      getTags: (existing: T) => string[];
    },
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await ops.findUnique(id);
    if (!existing) {
      throw new NotFoundException(ops.notFoundMessage);
    }

    await ops.deleteRecord(id);

    await this.auditLog.record({
      userId: actorId,
      action: ops.action,
      entityType: ops.entityType,
      entityId: id,
      before: existing,
      ipAddress,
    });

    await this.revalidate.revalidateTags(ops.getTags(existing));
  }

  // ============================================================================
  // Public Endpoints
  // ============================================================================

  async getBootstrap() {
    const [setting, pages, menuShowcaseSection] = await Promise.all([
      this.getSiteSettingOrThrow(),
      this.prisma.cmsPage.findMany({
        select: {
          slug: true,
          metaTitle: true,
          metaDescription: true,
          ogImageId: true,
          ogImage: true,
          updatedAt: true,
        },
        orderBy: { slug: 'asc' },
      }),
      typeof this.prisma.cmsSection?.findFirst === 'function'
        ? this.prisma.cmsSection.findFirst({
            where: {
              sectionKey: 'menu_showcase',
              isVisible: true,
              page: { slug: 'home' },
            },
            select: { contentJson: true },
          })
        : Promise.resolve(null),
    ]);

    const publicSettings = this.toPublicSiteSetting(setting);
    return {
      settings: publicSettings,
      pages,
      pageSlugs: pages.map((page) => page.slug),
      themeTokens: publicSettings.themeTokensJson,
      menuShowcase: menuShowcaseSection?.contentJson ?? null,
    };
  }

  async getPublicPage(slug: string) {
    const page = await this.prisma.cmsPage.findUnique({
      where: { slug },
      include: {
        ogImage: true,
        sections: {
          where: { isVisible: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!page) {
      throw new NotFoundException('CMS page not found');
    }

    const referencedIds = this.extractMediaIdsFromSections(page.sections);
    const resolvedMedia: Record<string, unknown> = {};
    if (referencedIds.length > 0) {
      const assets = await this.prisma.mediaAsset.findMany({
        where: { id: { in: referencedIds } },
      });
      for (const asset of assets) {
        resolvedMedia[asset.id] = asset;
        resolvedMedia[asset.storagePath] = asset;
      }
    }

    return {
      ...page,
      resolvedMedia,
    };
  }

  async listPublicExperiences() {
    const items = await this.prisma.experience.findMany({
      where: { isPublished: true },
      include: { heroImage: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return this.attachGalleryImages(items);
  }

  async getPublicExperienceBySlug(slug: string) {
    const item = await this.prisma.experience.findUnique({
      where: { slug },
      include: { heroImage: true },
    });
    if (!item || !item.isPublished) {
      throw new NotFoundException('Experience not found');
    }
    const [enriched] = await this.attachGalleryImages([item]);
    return enriched;
  }

  async listPublicAttractions() {
    const items = await this.prisma.attraction.findMany({
      where: { isPublished: true },
      include: { image: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return items.map((item) => this.serializeAttraction(item));
  }

  async listPublicGallery(category?: string) {
    const parsedCategory = category
      ? this.parseOrThrow(GalleryCategorySchema, category)
      : undefined;

    return this.prisma.galleryItem.findMany({
      where: {
        isPublished: true,
        ...(parsedCategory ? { category: parsedCategory } : {}),
      },
      include: { mediaAsset: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async listPublicTestimonials() {
    return this.prisma.testimonial.findMany({
      where: { isPublished: true },
      include: { avatarMedia: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async listPublicFaqs(scope?: string) {
    const parsedScope = scope
      ? this.parseOrThrow(FaqPageScopeSchema, scope)
      : undefined;

    return this.prisma.faqItem.findMany({
      where: {
        isPublished: true,
        ...(parsedScope ? { pageScope: parsedScope } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  // ============================================================================
  // Admin Settings & Pages
  // ============================================================================

  async getAdminSettings() {
    const setting = await this.getSiteSettingOrThrow();
    return this.toAdminSiteSetting(setting);
  }

  async updateSettings(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = this.parseOrThrow(SiteSettingUpdateSchema, input);
    if (Object.keys(parsed).length === 0) {
      throw new BadRequestException('At least one setting field must be provided');
    }
    const existing = await this.getSiteSettingOrThrow();

    const nextMinNights = parsed.minNights ?? existing.minNights;
    const nextMaxNights = parsed.maxNights ?? existing.maxNights;
    if (nextMaxNights < nextMinNights) {
      throw new BadRequestException(
        'maxNights must be greater than or equal to minNights',
      );
    }

    const nextFreeChildMaxAge =
      parsed.freeChildMaxAge ?? existing.freeChildMaxAge;
    const nextChildMealDiscountMaxAge =
      parsed.childMealDiscountMaxAge ?? existing.childMealDiscountMaxAge;
    if (nextChildMealDiscountMaxAge < nextFreeChildMaxAge) {
      throw new BadRequestException(
        'childMealDiscountMaxAge must be greater than or equal to freeChildMaxAge',
      );
    }

    await this.assertMediaAssetsExist([parsed.defaultOgImageId]);

    const { turnstileSecret, ...rest } = parsed;
    const updateData: Prisma.SiteSettingUncheckedUpdateInput = {
      ...(rest as Prisma.SiteSettingUncheckedUpdateInput),
    };

    if (parsed.turnstileSiteKey !== undefined) {
      updateData.turnstileSiteKey =
        parsed.turnstileSiteKey && parsed.turnstileSiteKey.length > 0
          ? parsed.turnstileSiteKey
          : null;
    }
    if (parsed.ga4MeasurementId !== undefined) {
      updateData.ga4MeasurementId =
        parsed.ga4MeasurementId && parsed.ga4MeasurementId.length > 0
          ? parsed.ga4MeasurementId
          : null;
    }
    if (parsed.gscVerificationToken !== undefined) {
      updateData.gscVerificationToken =
        parsed.gscVerificationToken && parsed.gscVerificationToken.length > 0
          ? parsed.gscVerificationToken
          : null;
    }

    if (turnstileSecret !== undefined) {
      updateData.turnstileSecretEncrypted =
        turnstileSecret && turnstileSecret.length > 0
          ? this.encryption.encrypt(turnstileSecret)
          : null;
    }

    const updated = await this.prisma.siteSetting.update({
      where: { id: 'default' },
      data: updateData,
      include: { defaultOgImage: true },
    });

    const beforeView = this.toAdminSiteSetting(existing);
    const afterView = this.toAdminSiteSetting(updated);

    await this.auditLog.record({
      userId: actorId,
      action: 'SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      entityId: 'default',
      before: beforeView,
      after: afterView,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'settings']);
    return afterView;
  }

  async listAdminPages() {
    return this.prisma.cmsPage.findMany({
      include: {
        ogImage: true,
        sections: {
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { slug: 'asc' },
    });
  }

  async updatePage(
    slug: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(UpdateCmsPageSchema, input);
    const existing = await this.prisma.cmsPage.findUnique({
      where: { slug },
    });
    if (!existing) {
      throw new NotFoundException('CMS page not found');
    }

    await this.assertMediaAssetsExist([parsed.ogImageId]);

    const updated = await this.prisma.cmsPage.update({
      where: { slug },
      data: parsed,
      include: {
        ogImage: true,
        sections: { orderBy: { sortOrder: 'asc' } },
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'CMS_PAGE_UPDATED',
      entityType: 'CmsPage',
      entityId: updated.id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', `page:${slug}`]);
    return updated;
  }

  async updateSection(
    slug: string,
    sectionKey: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('Invalid section payload');
    }

    const rawObj = input as Record<string, unknown>;
    const hasContentJson = Object.prototype.hasOwnProperty.call(
      rawObj,
      'contentJson',
    );
    const keys = Object.keys(rawObj);
    const onlyMetaKeys =
      keys.length > 0 &&
      keys.every((k) => k === 'isVisible' || k === 'sortOrder');

    const meta = hasContentJson || onlyMetaKeys
      ? this.parseOrThrow(SectionMetaSchema, rawObj)
      : {};

    let validatedContent: Record<string, unknown> | undefined;
    if (!onlyMetaKeys) {
      const candidateContent = hasContentJson ? rawObj.contentJson : rawObj;
      const contentSchema: z.ZodTypeAny =
        sectionKey in CmsSectionSchemas
          ? CmsSectionSchemas[sectionKey as CmsSectionKey]
          : z.record(z.unknown());
      validatedContent = this.parseOrThrow(
        contentSchema,
        candidateContent,
      ) as Record<string, unknown>;
    }

    const page = await this.prisma.cmsPage.findUnique({
      where: { slug },
    });
    if (!page) {
      throw new NotFoundException('CMS page not found');
    }

    const existingSection = await this.prisma.cmsSection.findUnique({
      where: {
        pageId_sectionKey: {
          pageId: page.id,
          sectionKey,
        },
      },
    });

    if (onlyMetaKeys && !existingSection) {
      throw new BadRequestException(
        'contentJson is required when creating a new CMS section',
      );
    }

    const saved = await this.prisma.cmsSection.upsert({
      where: {
        pageId_sectionKey: {
          pageId: page.id,
          sectionKey,
        },
      },
      update: {
        ...(validatedContent !== undefined
          ? { contentJson: validatedContent as Prisma.InputJsonValue }
          : {}),
        ...(meta.isVisible !== undefined ? { isVisible: meta.isVisible } : {}),
        ...(meta.sortOrder !== undefined ? { sortOrder: meta.sortOrder } : {}),
      },
      create: {
        pageId: page.id,
        sectionKey,
        sortOrder: meta.sortOrder ?? 0,
        isVisible: meta.isVisible ?? true,
        contentJson: (validatedContent ??
          existingSection?.contentJson) as Prisma.InputJsonValue,
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'CMS_SECTION_UPDATED',
      entityType: 'CmsSection',
      entityId: saved.id,
      before: existingSection ?? undefined,
      after: saved,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', `page:${slug}`]);
    return saved;
  }

  // ============================================================================
  // Admin Experiences CRUD + Reorder
  // ============================================================================

  async listAdminExperiences() {
    const items = await this.prisma.experience.findMany({
      include: { heroImage: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return this.attachGalleryImages(items);
  }

  async createExperience(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(ExperienceCreateSchema, input);
    await this.assertMediaAssetsExist([
      parsed.heroImageId,
      ...parsed.galleryImageIds,
    ]);

    let created;
    try {
      created = await this.prisma.experience.create({
        data: parsed,
        include: { heroImage: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An experience with this slug already exists',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'EXPERIENCE_CREATED',
      entityType: 'Experience',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    await this.revalidate.revalidateTags([
      'cms',
      'experiences',
      `experience:${created.slug}`,
    ]);
    const [enriched] = await this.attachGalleryImages([created]);
    return enriched;
  }

  async updateExperience(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(ExperienceUpdateSchema, input);
    const existing = await this.prisma.experience.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Experience not found');
    }

    await this.assertMediaAssetsExist([
      parsed.heroImageId,
      ...(parsed.galleryImageIds ?? []),
    ]);

    let updated;
    try {
      updated = await this.prisma.experience.update({
        where: { id },
        data: parsed,
        include: { heroImage: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An experience with this slug already exists',
        );
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'EXPERIENCE_UPDATED',
      entityType: 'Experience',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags([
      'cms',
      'experiences',
      `experience:${existing.slug}`,
      `experience:${updated.slug}`,
    ]);
    const [enriched] = await this.attachGalleryImages([updated]);
    return enriched;
  }

  async reorderExperiences(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    return this.reorderEntities(
      input,
      (id, sortOrder) =>
        this.prisma.experience.update({
          where: { id },
          data: { sortOrder },
        }),
      {
        action: 'EXPERIENCES_REORDERED',
        entityType: 'Experience',
        actorId,
        ipAddress,
      },
      ['cms', 'experiences'],
    );
  }

  async deleteExperience(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.deleteEntity(
      id,
      {
        notFoundMessage: 'Experience not found',
        findUnique: (entityId) =>
          this.prisma.experience.findUnique({ where: { id: entityId } }),
        deleteRecord: (entityId) =>
          this.prisma.experience.delete({ where: { id: entityId } }),
        action: 'EXPERIENCE_DELETED',
        entityType: 'Experience',
        getTags: (existing) => [
          'cms',
          'experiences',
          `experience:${existing.slug}`,
        ],
      },
      actorId,
      ipAddress,
    );
  }

  // ============================================================================
  // Admin Attractions CRUD + Reorder
  // ============================================================================

  async listAdminAttractions() {
    const items = await this.prisma.attraction.findMany({
      include: { image: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return items.map((item) => this.serializeAttraction(item));
  }

  async createAttraction(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(AttractionCreateSchema, input);
    await this.assertMediaAssetsExist([parsed.imageId]);

    const created = await this.prisma.attraction.create({
      data: parsed,
      include: { image: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ATTRACTION_CREATED',
      entityType: 'Attraction',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'attractions']);
    return this.serializeAttraction(created);
  }

  async updateAttraction(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(AttractionUpdateSchema, input);
    const existing = await this.prisma.attraction.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Attraction not found');
    }

    await this.assertMediaAssetsExist([parsed.imageId]);

    const updated = await this.prisma.attraction.update({
      where: { id },
      data: parsed,
      include: { image: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ATTRACTION_UPDATED',
      entityType: 'Attraction',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'attractions']);
    return this.serializeAttraction(updated);
  }

  async reorderAttractions(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const items = await this.reorderEntities(
      input,
      (id, sortOrder) =>
        this.prisma.attraction.update({
          where: { id },
          data: { sortOrder },
        }),
      {
        action: 'ATTRACTIONS_REORDERED',
        entityType: 'Attraction',
        actorId,
        ipAddress,
      },
      ['cms', 'attractions'],
    );
    return items.map((item) => this.serializeAttraction(item));
  }

  async deleteAttraction(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.deleteEntity(
      id,
      {
        notFoundMessage: 'Attraction not found',
        findUnique: (entityId) =>
          this.prisma.attraction.findUnique({ where: { id: entityId } }),
        deleteRecord: (entityId) =>
          this.prisma.attraction.delete({ where: { id: entityId } }),
        action: 'ATTRACTION_DELETED',
        entityType: 'Attraction',
        getTags: () => ['cms', 'attractions'],
      },
      actorId,
      ipAddress,
    );
  }

  // ============================================================================
  // Admin Gallery CRUD + Reorder
  // ============================================================================

  async listAdminGallery(category?: string) {
    const parsedCategory = category
      ? this.parseOrThrow(GalleryCategorySchema, category)
      : undefined;

    return this.prisma.galleryItem.findMany({
      where: parsedCategory ? { category: parsedCategory } : undefined,
      include: { mediaAsset: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createGalleryItem(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(GalleryItemCreateSchema, input);
    await this.assertMediaAssetsExist([parsed.mediaAssetId]);

    const created = await this.prisma.galleryItem.create({
      data: parsed,
      include: { mediaAsset: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'GALLERY_ITEM_CREATED',
      entityType: 'GalleryItem',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'gallery']);
    return created;
  }

  async updateGalleryItem(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(GalleryItemUpdateSchema, input);
    const existing = await this.prisma.galleryItem.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Gallery item not found');
    }

    await this.assertMediaAssetsExist([parsed.mediaAssetId]);

    const updated = await this.prisma.galleryItem.update({
      where: { id },
      data: parsed,
      include: { mediaAsset: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'GALLERY_ITEM_UPDATED',
      entityType: 'GalleryItem',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'gallery']);
    return updated;
  }

  async reorderGallery(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    return this.reorderEntities(
      input,
      (id, sortOrder) =>
        this.prisma.galleryItem.update({
          where: { id },
          data: { sortOrder },
        }),
      {
        action: 'GALLERY_REORDERED',
        entityType: 'GalleryItem',
        actorId,
        ipAddress,
      },
      ['cms', 'gallery'],
    );
  }

  async deleteGalleryItem(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.deleteEntity(
      id,
      {
        notFoundMessage: 'Gallery item not found',
        findUnique: (entityId) =>
          this.prisma.galleryItem.findUnique({ where: { id: entityId } }),
        deleteRecord: (entityId) =>
          this.prisma.galleryItem.delete({ where: { id: entityId } }),
        action: 'GALLERY_ITEM_DELETED',
        entityType: 'GalleryItem',
        getTags: () => ['cms', 'gallery'],
      },
      actorId,
      ipAddress,
    );
  }

  // ============================================================================
  // Admin Testimonials CRUD + Reorder
  // ============================================================================

  async listAdminTestimonials() {
    return this.prisma.testimonial.findMany({
      include: { avatarMedia: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createTestimonial(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(TestimonialCreateSchema, input);
    await this.assertMediaAssetsExist([parsed.avatarMediaId]);

    const created = await this.prisma.testimonial.create({
      data: parsed,
      include: { avatarMedia: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'TESTIMONIAL_CREATED',
      entityType: 'Testimonial',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'testimonials']);
    return created;
  }

  async updateTestimonial(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(TestimonialUpdateSchema, input);
    const existing = await this.prisma.testimonial.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Testimonial not found');
    }

    await this.assertMediaAssetsExist([parsed.avatarMediaId]);

    const updated = await this.prisma.testimonial.update({
      where: { id },
      data: parsed,
      include: { avatarMedia: true },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'TESTIMONIAL_UPDATED',
      entityType: 'Testimonial',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'testimonials']);
    return updated;
  }

  async reorderTestimonials(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    return this.reorderEntities(
      input,
      (id, sortOrder) =>
        this.prisma.testimonial.update({
          where: { id },
          data: { sortOrder },
        }),
      {
        action: 'TESTIMONIALS_REORDERED',
        entityType: 'Testimonial',
        actorId,
        ipAddress,
      },
      ['cms', 'testimonials'],
    );
  }

  async deleteTestimonial(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.deleteEntity(
      id,
      {
        notFoundMessage: 'Testimonial not found',
        findUnique: (entityId) =>
          this.prisma.testimonial.findUnique({ where: { id: entityId } }),
        deleteRecord: (entityId) =>
          this.prisma.testimonial.delete({ where: { id: entityId } }),
        action: 'TESTIMONIAL_DELETED',
        entityType: 'Testimonial',
        getTags: () => ['cms', 'testimonials'],
      },
      actorId,
      ipAddress,
    );
  }

  // ============================================================================
  // Admin FAQs CRUD + Reorder
  // ============================================================================

  async listAdminFaqs(scope?: string) {
    const parsedScope = scope
      ? this.parseOrThrow(FaqPageScopeSchema, scope)
      : undefined;

    return this.prisma.faqItem.findMany({
      where: parsedScope ? { pageScope: parsedScope } : undefined,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createFaq(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = this.parseOrThrow(FaqItemCreateSchema, input);

    const created = await this.prisma.faqItem.create({
      data: parsed,
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'FAQ_CREATED',
      entityType: 'FaqItem',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'faqs']);
    return created;
  }

  async updateFaq(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = this.parseOrThrow(FaqItemUpdateSchema, input);
    const existing = await this.prisma.faqItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('FAQ item not found');
    }

    const updated = await this.prisma.faqItem.update({
      where: { id },
      data: parsed,
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'FAQ_UPDATED',
      entityType: 'FaqItem',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    await this.revalidate.revalidateTags(['cms', 'faqs']);
    return updated;
  }

  async reorderFaqs(input: unknown, actorId?: string, ipAddress?: string) {
    return this.reorderEntities(
      input,
      (id, sortOrder) =>
        this.prisma.faqItem.update({
          where: { id },
          data: { sortOrder },
        }),
      {
        action: 'FAQS_REORDERED',
        entityType: 'FaqItem',
        actorId,
        ipAddress,
      },
      ['cms', 'faqs'],
    );
  }

  async deleteFaq(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.deleteEntity(
      id,
      {
        notFoundMessage: 'FAQ item not found',
        findUnique: (entityId) =>
          this.prisma.faqItem.findUnique({ where: { id: entityId } }),
        deleteRecord: (entityId) =>
          this.prisma.faqItem.delete({ where: { id: entityId } }),
        action: 'FAQ_DELETED',
        entityType: 'FaqItem',
        getTags: () => ['cms', 'faqs'],
      },
      actorId,
      ipAddress,
    );
  }
}
