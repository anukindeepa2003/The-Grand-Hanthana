import { describe, expect, it } from 'vitest';
import {
  CmsSectionSchemas,
  DEFAULT_THEME_TOKENS,
  RoomCategoryInputSchema,
  SiteSettingUpdateSchema,
  SocialLinksSchema,
  ThemeTokensSchema,
  renderTemplate,
  type CmsSectionKey,
} from '@hanthana/shared';
import { buildSeedData } from './seed-data';

describe('Verified Grand Hanthana Seed Data Builder', () => {
  it('produces complete SiteSetting matching verified property facts and Hanthana theme tokens', () => {
    const data = buildSeedData();
    const { siteSetting } = data;

    expect(siteSetting.id).toBe('default');
    expect(siteSetting.propertyName).toBe('The Grand Hanthana');
    expect(siteSetting.address).toBe(
      'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka',
    );
    expect(siteSetting.elevationLabel).toBe('2,500 FT');
    expect(siteSetting.establishedYear).toBe(2024);
    expect(siteSetting.phoneLandline).toBe('+94 81 450 5385');
    expect(siteSetting.phoneMobile).toBe('+94 71 023 2344');
    expect(siteSetting.whatsappNumber).toBe('+94 71 023 2344');
    expect(siteSetting.email).toBe('info@grandhanthana.com');
    expect(siteSetting.latitude).toBeCloseTo(7.2804565, 7);
    expect(siteSetting.longitude).toBeCloseTo(80.6276856, 7);
    expect(siteSetting.timezone).toBe('Asia/Colombo');
    expect(siteSetting.checkInTime).toBe('14:00');
    expect(siteSetting.checkOutTime).toBe('11:00');
    expect(siteSetting.sameDayCutoffHour).toBe(9);
    expect(siteSetting.pendingHoldHours).toBe(24);
    expect(siteSetting.maxActivePendingPerGuest).toBe(2);
    expect(siteSetting.includePendingInIcalExport).toBe(true);
    expect(siteSetting.icalPollIntervalMinutes).toBe(10);
    expect(siteSetting.directBookingEnabled).toBe(true);
    expect(siteSetting.otaLinksAdminEnabled).toBe(true);
    expect(siteSetting.otaFallbackEnabled).toBe(true);
    expect(siteSetting.otaFallbackFailureThreshold).toBe(5);
    expect(siteSetting.enableResidentTier).toBe(true);
    expect(siteSetting.usdToLkrRate).toBe(320);
    expect(siteSetting.residentServiceChargePct).toBe(10);
    expect(siteSetting.internationalServiceChargePct).toBe(0);
    expect(siteSetting.freeChildMaxAge).toBe(5);
    expect(siteSetting.childMealDiscountMaxAge).toBe(12);
    expect(siteSetting.childMealDiscountPct).toBe(50);
    expect(siteSetting.extraChildBedRateUsd).toBe(15);
    expect(siteSetting.extraChildBedRateLkr).toBe(4500);

    expect(ThemeTokensSchema.parse(siteSetting.themeTokensJson)).toEqual(
      DEFAULT_THEME_TOKENS,
    );
    expect(SocialLinksSchema.safeParse(siteSetting.socialLinksJson).success).toBe(
      true,
    );

    const settingsValidation = SiteSettingUpdateSchema.safeParse({
      ...siteSetting,
      turnstileSecret: null,
    });
    expect(settingsValidation.success).toBe(true);

    const renderedWa = renderTemplate(siteSetting.whatsappConfirmTemplate, {
      guestName: 'Amal',
      bookingRef: 'GH-2026-0001',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      totalFormatted: 'LKR 70,000',
    });
    expect(renderedWa).toContain('GH-2026-0001');
    expect(renderedWa).not.toMatch(/\{\{.*\}\}/);
  });

  it('produces all 4 Meal Plans with exact verified rates', () => {
    const { mealPlans } = buildSeedData();

    expect(mealPlans).toHaveLength(4);
    const byCode = Object.fromEntries(mealPlans.map((m) => [m.code, m]));

    expect(byCode.RO).toMatchObject({
      pricePerAdultPerNightUsd: 0,
      pricePerAdultPerNightLkr: 0,
    });
    expect(byCode.BB).toMatchObject({
      pricePerAdultPerNightUsd: 10,
      pricePerAdultPerNightLkr: 2500,
    });
    expect(byCode.HB).toMatchObject({
      pricePerAdultPerNightUsd: 22,
      pricePerAdultPerNightLkr: 5500,
    });
    expect(byCode.FB).toMatchObject({
      pricePerAdultPerNightUsd: 35,
      pricePerAdultPerNightLkr: 8500,
    });
  });

  it('produces all 6 Room Categories, 6 active RoomUnits, and 6 64-char hex IcalExportFeeds', () => {
    const { roomCategories } = buildSeedData();

    expect(roomCategories).toHaveLength(6);

    const bySlug = Object.fromEntries(roomCategories.map((c) => [c.slug, c]));

    expect(bySlug['grand-deluxe-family-suite']).toMatchObject({
      name: 'Grand Deluxe Family Suite',
      badgeLabel: 'SUITE',
      sizeSqm: 55,
      intlBaseRateUsd: 130,
      intlBaseGuests: 2,
      intlMaxGuests: 4,
      intlExtraGuestRateUsd: 25,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 35000,
      localBaseGuests: 2,
      localMaxGuests: 4,
      localExtraGuestRateLkr: 4500,
      localDefaultMealPlanCode: 'RO',
    });

    expect(bySlug['deluxe-double-room']).toMatchObject({
      name: 'Deluxe Double Room',
      badgeLabel: 'ROOM',
      sizeSqm: 35,
      intlBaseRateUsd: 75,
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: 20,
      localBaseRateLkr: 22000,
      localBaseGuests: 2,
      localMaxGuests: 3,
      localExtraGuestRateLkr: 3500,
    });

    expect(bySlug['superior-double-room']).toMatchObject({
      name: 'Superior Double Room',
      badgeLabel: 'ROOM',
      sizeSqm: 26,
      intlBaseRateUsd: 60,
      intlBaseGuests: 2,
      intlMaxGuests: 2,
      intlExtraGuestRateUsd: 15,
      localBaseRateLkr: 17000,
      localBaseGuests: 2,
      localMaxGuests: 2,
      localExtraGuestRateLkr: 3000,
    });

    expect(bySlug['standard-family-room']).toMatchObject({
      name: 'Standard Family Room',
      badgeLabel: 'SUITE',
      sizeSqm: 40,
      intlBaseRateUsd: 85,
      intlBaseGuests: 3,
      intlMaxGuests: 4,
      intlExtraGuestRateUsd: 20,
      localBaseRateLkr: 25000,
      localBaseGuests: 3,
      localMaxGuests: 4,
      localExtraGuestRateLkr: 4000,
    });

    expect(bySlug['twin-brown-room']).toMatchObject({
      name: 'Twin Brown Room',
      badgeLabel: 'ROOM',
      sizeSqm: 32,
      intlBaseRateUsd: 70,
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: 18,
      localBaseRateLkr: 20000,
      localBaseGuests: 2,
      localMaxGuests: 3,
      localExtraGuestRateLkr: 3000,
    });

    expect(bySlug['twin-non-view-room']).toMatchObject({
      name: 'Twin Non-View Room',
      badgeLabel: 'ROOM',
      sizeSqm: 28,
      intlBaseRateUsd: 65,
      intlBaseGuests: 2,
      intlMaxGuests: 2,
      intlExtraGuestRateUsd: 15,
      localBaseRateLkr: 18000,
      localBaseGuests: 2,
      localMaxGuests: 2,
      localExtraGuestRateLkr: 2500,
    });

    const unitCodes = new Set<string>();
    const exportTokens = new Set<string>();

    for (const cat of roomCategories) {
      expect(cat.intlDefaultMealPlanCode).toBe('BB');
      expect(cat.localDefaultMealPlanCode).toBe('RO');
      expect(RoomCategoryInputSchema.safeParse(cat).success).toBe(true);

      expect(cat.units).toHaveLength(1);
      const unit = cat.units[0];
      expect(unit.isActive).toBe(true);
      expect(unit.directBookingPaused).toBe(false);
      unitCodes.add(unit.unitCode);

      expect(unit.exportToken).toMatch(/^[0-9a-f]{64}$/);
      exportTokens.add(unit.exportToken);
    }

    expect(unitCodes.size).toBe(6);
    expect(exportTokens.size).toBe(6);
  });

  it('produces all 8 Extra Services with exact categories, modes, prices, and image assets', () => {
    const { extraServices, mediaAssets } = buildSeedData();
    const mediaIds = new Set(mediaAssets.map((m) => m.id));

    expect(extraServices).toHaveLength(8);
    const bySlug = Object.fromEntries(extraServices.map((e) => [e.slug, e]));

    expect(bySlug['bia-airport-transfer']).toMatchObject({
      category: 'TRANSPORT',
      pricingMode: 'PER_STAY',
      supportsReturnOption: true,
      requiresNotes: true,
      priceUsd: 95,
      priceLkr: 28000,
    });
    expect(bySlug['kandy-railway-station-pickup']).toMatchObject({
      category: 'TRANSPORT',
      pricingMode: 'PER_STAY',
      supportsReturnOption: true,
      requiresNotes: true,
      priceUsd: 12,
      priceLkr: 3500,
    });
    expect(bySlug['guided-hanthana-peak-hike']).toMatchObject({
      category: 'ACTIVITY',
      pricingMode: 'PER_GUEST',
      priceUsd: 20,
      priceLkr: 5000,
    });
    expect(bySlug['extra-bed']).toMatchObject({
      category: 'ROOM_EXTRA',
      pricingMode: 'PER_NIGHT',
      priceUsd: 15,
      priceLkr: 4500,
    });
    expect(bySlug['private-terrace-dinner-setup']).toMatchObject({
      category: 'ACTIVITY',
      pricingMode: 'PER_STAY',
      priceUsd: 45,
      priceLkr: 12000,
    });
    expect(bySlug['ceylon-tea-tasting-session']).toMatchObject({
      category: 'ACTIVITY',
      pricingMode: 'PER_GUEST',
      priceUsd: 12,
      priceLkr: 3500,
    });
    expect(bySlug['sacred-kandy-half-day-tour']).toMatchObject({
      category: 'TRANSPORT',
      pricingMode: 'PER_STAY',
      priceUsd: 38,
      priceLkr: 10500,
    });
    expect(bySlug['floral-celebration-turndown']).toMatchObject({
      category: 'ROOM_EXTRA',
      pricingMode: 'PER_STAY',
      priceUsd: 25,
      priceLkr: 7500,
    });

    for (const ex of extraServices) {
      expect(ex.imageId).toBeTruthy();
      expect(mediaIds.has(ex.imageId!)).toBe(true);
    }
  });

  it('produces 5 Experiences/Facilities, 8 Kandy Attractions with exact km, 3 Testimonials, and scoped FAQs', () => {
    const { experiences, attractions, testimonials, faqItems } = buildSeedData();

    expect(experiences).toHaveLength(5);
    expect(new Set(experiences.map((e) => e.category))).toEqual(
      new Set(['FACILITY', 'EXPERIENCE']),
    );

    expect(attractions).toHaveLength(8);
    expect(
      attractions.map((a) => ({ name: a.name, distanceKm: a.distanceKm })),
    ).toEqual([
      { name: 'Dunumadalawa Forest', distanceKm: 0.5 },
      { name: 'Ceylon Tea Museum', distanceKm: 2.0 },
      { name: 'Hanthana Birds Park', distanceKm: 2.3 },
      { name: 'Sadagiri Maha Seya', distanceKm: 4.1 },
      { name: 'Sri Dalada Maligawa', distanceKm: 4.3 },
      { name: 'Kandy Lake', distanceKm: 4.3 },
      { name: 'Bahirawakanda Temple', distanceKm: 8.8 },
      { name: 'Royal Botanical Garden', distanceKm: 9.1 },
    ]);

    expect(testimonials).toHaveLength(3);
    for (const t of testimonials) {
      expect(t.rating).toBeGreaterThanOrEqual(1);
      expect(t.rating).toBeLessThanOrEqual(5);
    }

    const scopes = new Set(faqItems.map((f) => f.pageScope));
    expect(scopes).toEqual(new Set(['HOME', 'BOOKING', 'CONTACT']));
  });

  it('produces complete real MediaAssets, GalleryItems, and links every Room, Experience, and Attraction to valid MediaAssets', () => {
    const {
      mediaAssets,
      galleryItems,
      siteSetting,
      roomCategories,
      experiences,
      attractions,
    } = buildSeedData();

    expect(mediaAssets.length).toBeGreaterThanOrEqual(15);
    const mediaIds = new Set(mediaAssets.map((m) => m.id));
    expect(mediaIds.size).toBe(mediaAssets.length);
    expect(siteSetting.defaultOgImageId).toBeTruthy();
    expect(mediaIds.has(siteSetting.defaultOgImageId!)).toBe(true);

    for (const cat of roomCategories) {
      expect(mediaIds.has(cat.featuredImageId)).toBe(true);
      expect(cat.galleryImageIds.length).toBeGreaterThanOrEqual(4);
      for (const id of cat.galleryImageIds) {
        expect(mediaIds.has(id)).toBe(true);
      }
    }

    for (const exp of experiences) {
      expect(mediaIds.has(exp.heroImageId)).toBe(true);
    }

    for (const attr of attractions) {
      expect(mediaIds.has(attr.imageId)).toBe(true);
    }

    expect(galleryItems.length).toBeGreaterThanOrEqual(13);
    for (const item of galleryItems) {
      expect(mediaIds.has(item.mediaAssetId)).toBe(true);
    }
  });

  it('produces all 10 CmsPages whose sections validate cleanly against @hanthana/shared CmsSectionSchemas', () => {
    const { cmsPages } = buildSeedData();

    expect(cmsPages).toHaveLength(10);
    expect(cmsPages.map((p) => p.slug).sort()).toEqual([
      'about',
      'accommodation',
      'book',
      'booking-terms',
      'contact',
      'experiences',
      'gallery',
      'home',
      'privacy-policy',
      'terms-and-conditions',
    ]);

    for (const page of cmsPages) {
      expect(page.sections.length).toBeGreaterThan(0);
      for (const section of page.sections) {
        const schema = CmsSectionSchemas[section.sectionKey as CmsSectionKey];
        expect(schema).toBeDefined();
        const parsed = schema.safeParse(section.contentJson);
        if (!parsed.success) {
          throw new Error(
            `CMS validation failed on ${page.slug}.${section.sectionKey}: ${parsed.error.message}`,
          );
        }
        expect(parsed.success).toBe(true);
      }
    }

    for (const legalSlug of [
      'privacy-policy',
      'terms-and-conditions',
      'booking-terms',
    ]) {
      const legalPage = cmsPages.find((p) => p.slug === legalSlug);
      const legalSection = legalPage?.sections.find(
        (s) => s.sectionKey === 'legal_body',
      );
      expect(legalSection).toBeDefined();
      const body = (legalSection?.contentJson as { bodyMarkdown: string })
        .bodyMarkdown;
      expect(body.length).toBeGreaterThan(300);
    }
  });
});
