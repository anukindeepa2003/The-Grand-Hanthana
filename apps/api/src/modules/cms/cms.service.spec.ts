import { DEFAULT_THEME_TOKENS } from '@hanthana/shared';
import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../app.module';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { RevalidateService } from '../../common/revalidate/revalidate.service';
import { AdminCmsController } from './cms.controller';
import { CmsService } from './cms.service';

const TEST_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function makeDbSiteSetting(overrides: Record<string, unknown> = {}) {
  return {
    id: 'default',
    propertyName: 'The Grand Hanthana',
    tagline: 'Above the mist',
    address: 'No 72/17, Dunumadalawa Road, Hanthana, Kandy',
    elevationLabel: '2,500 FT',
    establishedYear: 2024,
    phoneLandline: '+94 81 450 5385',
    phoneMobile: '+94 71 023 2344',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    googleMapsEmbedUrl: '',
    latitude: '7.2804565',
    longitude: '80.6276856',
    socialLinksJson: { facebook: '', instagram: '' },
    timezone: 'Asia/Colombo',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    pendingHoldHours: 24,
    maxActivePendingPerGuest: 2,
    includePendingInIcalExport: true,
    icalPollIntervalMinutes: 10,
    turnstileSiteKey: null,
    turnstileSecretEncrypted: null,
    directBookingEnabled: true,
    otaLinksAdminEnabled: true,
    otaFallbackEnabled: true,
    otaFallbackFailureThreshold: 5,
    enableResidentTier: true,
    usdToLkrRate: '320.00',
    residentServiceChargePct: '10.00',
    internationalServiceChargePct: '0.00',
    freeChildMaxAge: 5,
    childMealDiscountMaxAge: 12,
    childMealDiscountPct: '50.00',
    extraChildBedRateUsd: '15.00',
    extraChildBedRateLkr: '4500.00',
    whatsappConfirmTemplate: 'Confirm {{bookingRef}}',
    whatsappDeclineTemplate: 'Decline {{bookingRef}}',
    whatsappGuestInquiryTemplate: 'Inquiry {{bookingRef}}',
    emailBookingReceivedSubject: 'Received {{bookingRef}}',
    emailBookingReceivedBody: 'Received body',
    emailBookingApprovedSubject: 'Approved {{bookingRef}}',
    emailBookingApprovedBody: 'Approved body',
    emailBookingDeclinedSubject: 'Declined {{bookingRef}}',
    emailBookingDeclinedBody: 'Declined body',
    themeTokensJson: { ...DEFAULT_THEME_TOKENS },
    defaultMetaTitle: 'The Grand Hanthana',
    defaultMetaDescription: 'Boutique hotel in Kandy',
    defaultOgImageId: null,
    defaultOgImage: null,
    ga4MeasurementId: null,
    gscVerificationToken: null,
    updatedAt: new Date('2026-12-16T00:00:00Z'),
    ...overrides,
  };
}

describe('CmsService', () => {
  let prisma: {
    siteSetting: {
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    cmsPage: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    cmsSection: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    mediaAsset: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    galleryItem: {
      update: ReturnType<typeof vi.fn>;
    };
    faqItem: {
      findUnique: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let encryption: EncryptionService;
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let revalidate: { revalidateTags: ReturnType<typeof vi.fn> };
  let cmsService: CmsService;

  beforeEach(() => {
    prisma = {
      siteSetting: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      cmsPage: {
        findMany: vi.fn().mockResolvedValue([
          {
            slug: 'home',
            metaTitle: 'Home',
            metaDescription: 'Home desc',
            ogImageId: null,
            updatedAt: new Date('2026-12-16T00:00:00Z'),
          },
          {
            slug: 'contact',
            metaTitle: 'Contact',
            metaDescription: 'Contact desc',
            ogImageId: null,
            updatedAt: new Date('2026-12-16T00:00:00Z'),
          },
        ]),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      cmsSection: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
      },
      mediaAsset: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      galleryItem: {
        update: vi.fn(),
      },
      faqItem: {
        findUnique: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (ops: Array<Promise<unknown>> | ((tx: unknown) => Promise<unknown>)) =>
        typeof ops === 'function' ? ops(prisma) : Promise.all(ops),
      ),
    };

    encryption = new EncryptionService({
      get: (key: string) =>
        key === 'ENCRYPTION_KEY' ? TEST_ENCRYPTION_KEY : undefined,
    });

    auditLog = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    revalidate = {
      revalidateTags: vi.fn().mockResolvedValue(undefined),
    };

    cmsService = new CmsService(
      prisma as unknown as PrismaService,
      encryption,
      auditLog as unknown as AuditLogService,
      revalidate as unknown as RevalidateService,
    );
  });

  it('getBootstrap() omits turnstileSecretEncrypted and computes turnstileEnabled', async () => {
    const encryptedSecret = encryption.encrypt('cf-secret-key-123456');
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeDbSiteSetting({
        turnstileSiteKey: '0x4AAAAAA_PUBLIC_KEY',
        turnstileSecretEncrypted: encryptedSecret,
      }),
    );

    const bootstrap = await cmsService.getBootstrap();

    expect(
      'turnstileSecretEncrypted' in
        (bootstrap.settings as Record<string, unknown>),
    ).toBe(false);
    expect(
      'turnstileSecretPreview' in
        (bootstrap.settings as Record<string, unknown>),
    ).toBe(false);
    expect(bootstrap.settings.turnstileEnabled).toBe(true);
    expect(bootstrap.settings.usdToLkrRate).toBe(320);
    expect(bootstrap.pageSlugs).toEqual(['home', 'contact']);
    expect(bootstrap.themeTokens).toEqual(DEFAULT_THEME_TOKENS);

    prisma.siteSetting.findUnique.mockResolvedValue(
      makeDbSiteSetting({
        turnstileSiteKey: '0x4AAAAAA_PUBLIC_KEY',
        turnstileSecretEncrypted: null,
      }),
    );
    const withoutSecret = await cmsService.getBootstrap();
    expect(withoutSecret.settings.turnstileEnabled).toBe(false);
  });

  it('getAdminSettings() masks turnstileSecretPreview instead of returning ciphertext', async () => {
    const encryptedSecret = encryption.encrypt('0xSECRET_KEY_VALUE_9876');
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeDbSiteSetting({
        turnstileSiteKey: '0xSITE_KEY',
        turnstileSecretEncrypted: encryptedSecret,
      }),
    );

    const adminSettings = await cmsService.getAdminSettings();

    expect(
      'turnstileSecretEncrypted' in (adminSettings as Record<string, unknown>),
    ).toBe(false);
    expect(adminSettings.turnstileSecretConfigured).toBe(true);
    expect(adminSettings.turnstileSecretPreview).toBe('************9876');
  });

  it('updateSettings() rejects maxNights < minNights and childMealDiscountMaxAge < freeChildMaxAge', async () => {
    prisma.siteSetting.findUnique.mockResolvedValue(
      makeDbSiteSetting({ minNights: 3, maxNights: 10, freeChildMaxAge: 5, childMealDiscountMaxAge: 12 }),
    );

    await expect(
      cmsService.updateSettings({ maxNights: 2 }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      cmsService.updateSettings(
        { minNights: 6, maxNights: 4 },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      cmsService.updateSettings(
        { childMealDiscountMaxAge: 4 },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.siteSetting.update).not.toHaveBeenCalled();
    expect(auditLog.record).not.toHaveBeenCalled();
    expect(revalidate.revalidateTags).not.toHaveBeenCalled();
  });

  it('updateSettings() encrypts turnstileSecret, logs redacted AuditLog, and calls revalidateTags(["cms", "settings"])', async () => {
    const existing = makeDbSiteSetting();
    prisma.siteSetting.findUnique.mockResolvedValue(existing);
    prisma.siteSetting.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        ...existing,
        ...data,
      }),
    );

    const updated = await cmsService.updateSettings(
      {
        minNights: 2,
        maxNights: 14,
        turnstileSiteKey: '0x4AAAAAA_SITE',
        turnstileSecret: '0x4AAAAAA_SECRET_1234',
      },
      'admin-1',
      '10.0.0.10',
    );

    const updateArg = prisma.siteSetting.update.mock.calls[0][0];
    expect(updateArg.data.turnstileSecret).toBeUndefined();
    expect(typeof updateArg.data.turnstileSecretEncrypted).toBe('string');
    expect(
      encryption.decrypt(updateArg.data.turnstileSecretEncrypted),
    ).toBe('0x4AAAAAA_SECRET_1234');

    expect(updated.turnstileEnabled).toBe(true);
    expect(updated.turnstileSecretPreview).toBe('************1234');
    expect(
      'turnstileSecretEncrypted' in (updated as Record<string, unknown>),
    ).toBe(false);

    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'SETTINGS_UPDATED',
        entityType: 'SiteSetting',
        entityId: 'default',
        ipAddress: '10.0.0.10',
      }),
    );

    const auditPayload = auditLog.record.mock.calls[0][0];
    expect(JSON.stringify(auditPayload)).not.toContain('0x4AAAAAA_SECRET_1234');
    expect(JSON.stringify(auditPayload)).not.toContain(
      updateArg.data.turnstileSecretEncrypted,
    );

    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['cms', 'settings']);
  });

  it('updateSection() rejects invalid hero payload via Zod and saves + revalidates valid hero payload', async () => {
    prisma.cmsPage.findUnique.mockResolvedValue({
      id: 'page-home',
      slug: 'home',
      metaTitle: 'Home',
      metaDescription: 'Desc',
      ogImageId: null,
      updatedAt: new Date(),
    });

    await expect(
      cmsService.updateSection(
        'home',
        'hero',
        { eyebrow: '' },
        'staff-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.cmsSection.upsert).not.toHaveBeenCalled();
    expect(revalidate.revalidateTags).not.toHaveBeenCalled();

    const validHero = {
      eyebrow: '2,500 FT · Hanthana, Kandy',
      headlinePrimary: 'Above the mist,',
      headlineMuted: 'Kandy below.',
      subtitle: 'A sanctuary set in the quiet Hanthana ridge.',
      ctaLabel: 'Check availability',
      ctaHref: '/book',
      imageUrl: '/uploads/hero.webp',
      imageAlt: 'Mist over Hanthana mountains',
    };

    prisma.cmsSection.findUnique.mockResolvedValue(null);
    prisma.cmsSection.upsert.mockResolvedValue({
      id: 'sec-hero',
      pageId: 'page-home',
      sectionKey: 'hero',
      sortOrder: 1,
      isVisible: true,
      contentJson: validHero,
      updatedAt: new Date(),
    });

    const saved = await cmsService.updateSection(
      'home',
      'hero',
      validHero,
      'staff-1',
      '10.0.0.11',
    );

    expect(saved.sectionKey).toBe('hero');
    expect(saved.contentJson).toEqual(validHero);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'staff-1',
        action: 'CMS_SECTION_UPDATED',
        entityType: 'CmsSection',
        entityId: 'sec-hero',
        ipAddress: '10.0.0.11',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith([
      'cms',
      'page:home',
    ]);
  });

  it('reorders gallery items in a transaction, records AuditLog, and calls revalidateTags(["cms", "gallery"])', async () => {
    prisma.galleryItem.update.mockImplementation(
      async ({ where, data }: { where: { id: string }; data: { sortOrder: number } }) => ({
        id: where.id,
        sortOrder: data.sortOrder,
      }),
    );

    await cmsService.reorderGallery(
      { orderedIds: ['gal-2', 'gal-1'] },
      'staff-1',
      '10.0.0.12',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.galleryItem.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'gal-2' },
      data: { sortOrder: 1 },
    });
    expect(prisma.galleryItem.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'gal-1' },
      data: { sortOrder: 2 },
    });
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'staff-1',
        action: 'GALLERY_REORDERED',
        entityType: 'GalleryItem',
        ipAddress: '10.0.0.12',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['cms', 'gallery']);
  });

  it('resolves uploaded media inside getPublicPage(), deletes FAQ with AuditLog, and enforces AdminCmsController RBAC', async () => {
    const mediaId = '11111111-2222-4333-8444-555555555555';
    const mediaAsset = {
      id: mediaId,
      storagePath: `/uploads/${mediaId}.webp`,
      mediumPath: `/uploads/${mediaId}-md.webp`,
      thumbPath: `/uploads/${mediaId}-sm.webp`,
      altText: 'Hero view',
    };

    prisma.cmsPage.findUnique.mockResolvedValue({
      id: 'page-home',
      slug: 'home',
      metaTitle: 'Home',
      metaDescription: 'Desc',
      ogImageId: null,
      ogImage: null,
      sections: [
        {
          id: 'sec-1',
          sectionKey: 'hero',
          sortOrder: 1,
          isVisible: true,
          contentJson: {
            imageUrl: `/uploads/${mediaId}.webp`,
          },
        },
      ],
    });
    prisma.mediaAsset.findMany.mockResolvedValue([mediaAsset]);

    const publicPage = await cmsService.getPublicPage('home');
    expect(publicPage.resolvedMedia[mediaId]).toEqual(mediaAsset);
    expect(publicPage.resolvedMedia[mediaAsset.storagePath]).toEqual(
      mediaAsset,
    );

    const faq = { id: 'faq-1', pageScope: 'HOME', question: 'Q', answer: 'A' };
    prisma.faqItem.findUnique.mockResolvedValue(faq);
    prisma.faqItem.delete.mockResolvedValue(faq);

    await cmsService.deleteFaq('faq-1', 'admin-1', '10.0.0.15');
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'FAQ_DELETED',
        entityType: 'FaqItem',
        entityId: 'faq-1',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['cms', 'faqs']);

    expect(
      Reflect.getMetadata(ROLES_KEY, AdminCmsController.prototype.updateSettings),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminCmsController.prototype.getSettings),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminCmsController.prototype.updateSection),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AdminCmsController.prototype.deleteExperience,
      ),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AdminCmsController.prototype.deleteAttraction,
      ),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AdminCmsController.prototype.deleteGalleryItem,
      ),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AdminCmsController.prototype.deleteTestimonial,
      ),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminCmsController.prototype.deleteFaq),
    ).toEqual(['SUPER_ADMIN']);
  });

  it('compiles AppModule cleanly with all Task 4 providers and controllers wired', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    expect(moduleRef.get(CmsService)).toBeDefined();
    expect(moduleRef.get(AdminCmsController)).toBeDefined();
    await moduleRef.close();
  });
});
