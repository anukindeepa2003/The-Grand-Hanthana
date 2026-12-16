import { describe, expect, it } from 'vitest';
import {
  CmsSectionSchemas,
  CreateBookingSchema,
  CreateEnquirySchema,
  DEFAULT_THEME_TOKENS,
  QuoteRequestSchema,
  RoomCategoryInputSchema,
  SiteSettingUpdateSchema,
  ThemeTokensSchema,
} from '../index';

describe('shared Zod schemas', () => {
  it('validates DEFAULT_THEME_TOKENS and rejects invalid hex colors', () => {
    expect(ThemeTokensSchema.parse(DEFAULT_THEME_TOKENS)).toEqual(
      DEFAULT_THEME_TOKENS,
    );
    expect(DEFAULT_THEME_TOKENS.surfaceCanvas).toBe('#FAF8F4');
    expect(DEFAULT_THEME_TOKENS.surfaceInverse).toBe('#1B2B22');
    expect(DEFAULT_THEME_TOKENS.accentPrimary).toBe('#9A6F44');

    const bad = ThemeTokensSchema.safeParse({
      ...DEFAULT_THEME_TOKENS,
      accentPrimary: 'not-a-hex',
    });
    expect(bad.success).toBe(false);
  });

  it('validates QuoteRequestSchema and enforces checkOutDate > checkInDate', () => {
    const valid = QuoteRequestSchema.safeParse({
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      countryCode: 'LK',
      adults: 2,
      children: 1,
      infants: 0,
      rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
      mealPlanCode: 'HB',
    });
    expect(valid.success).toBe(true);

    const withAllocations = QuoteRequestSchema.safeParse({
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      countryCode: 'GB',
      adults: 3,
      children: 1,
      infants: 1,
      rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 2 }],
      roomAllocations: [
        {
          roomCategoryId: 'cat-deluxe',
          assignedAdults: 2,
          assignedChildren: 0,
          assignedInfants: 1,
        },
        {
          roomCategoryId: 'cat-deluxe',
          assignedAdults: 1,
          assignedChildren: 1,
          assignedInfants: 0,
        },
      ],
    });
    expect(withAllocations.success).toBe(true);

    const reversed = QuoteRequestSchema.safeParse({
      checkInDate: '2026-12-22',
      checkOutDate: '2026-12-20',
      countryCode: 'LK',
      adults: 2,
      rooms: [{ roomCategoryId: 'cat-deluxe', quantity: 1 }],
    });
    expect(reversed.success).toBe(false);
  });

  it('validates CreateBookingSchema, rejects filled honeypot, and enforces checkOutDate > checkInDate', () => {
    const basePayload = {
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      countryCode: 'GB',
      adults: 2,
      children: 0,
      infants: 0,
      rooms: [{ roomCategoryId: 'cat-suite', quantity: 1 }],
      mealPlanCode: 'BB' as const,
      fullName: 'Elena Vance',
      email: 'elena@example.com',
      whatsappNumber: '+447700900123',
      acceptedTerms: true as const,
    };

    expect(CreateBookingSchema.safeParse(basePayload).success).toBe(true);

    expect(
      CreateBookingSchema.safeParse({
        ...basePayload,
        honeypot: 'http://spam-bot.example',
      }).success,
    ).toBe(false);

    expect(
      CreateBookingSchema.safeParse({
        ...basePayload,
        checkOutDate: '2026-12-20',
      }).success,
    ).toBe(false);
  });

  it('validates all CmsSectionSchemas keys and rejects malformed section data', () => {
    const expectedKeys = [
      'hero',
      'outside_bento',
      'dining',
      'day_timeline',
      'heritage_story',
      'arrival',
      'pre_footer',
      'about_story',
      'about_values',
      'about_timeline',
      'legal_body',
    ] as const;

    for (const key of expectedKeys) {
      expect(CmsSectionSchemas[key]).toBeDefined();
    }

    const heroValid = CmsSectionSchemas.hero.safeParse({
      eyebrow: 'Kandy · Hanthana Hills',
      headlinePrimary: 'Above the mist,',
      headlineMuted: 'tea hills and Kandy below',
      subtitle: 'An intimate sanctuary in the emerald hills.',
      ctaLabel: 'Check availability',
      ctaHref: '/book',
      imageUrl: '/uploads/hero.webp',
      imageAlt: 'The Grand Hanthana view',
    });
    expect(heroValid.success).toBe(true);

    const heroInvalid = CmsSectionSchemas.hero.safeParse({
      eyebrow: '',
    });
    expect(heroInvalid.success).toBe(false);

    const legalValid = CmsSectionSchemas.legal_body.safeParse({
      title: 'Privacy Policy',
      effectiveDate: '2026-12-01',
      bodyMarkdown: '## Privacy\n\nWe respect your data.',
    });
    expect(legalValid.success).toBe(true);
  });

  it('validates CreateEnquirySchema, RoomCategoryInputSchema, and SiteSettingUpdateSchema', () => {
    expect(
      CreateEnquirySchema.safeParse({
        fullName: 'Nimal Perera',
        email: 'nimal@example.lk',
        subject: 'Group retreat enquiry',
        message: 'Looking for 4 rooms in January.',
      }).success,
    ).toBe(true);

    expect(
      RoomCategoryInputSchema.safeParse({
        slug: 'hanthana-suite',
        name: 'Hanthana Suite',
        badgeLabel: 'SUITE',
        shortDescription: 'Panoramic tea valley suite.',
        fullDescription: 'Spacious sanctuary overlooking Hanthana.',
        sizeSqm: 58,
        bedConfig: '1 King Bed',
        viewLabel: 'Tea Valley View',
        amenitiesJson: [{ iconKey: 'wifi', label: 'High-speed Wi-Fi' }],
        includedPerksJson: ['Welcome Drinks', 'Breakfast'],
        intlBaseRateUsd: 185,
        intlBaseGuests: 2,
        intlMaxGuests: 3,
        intlExtraGuestRateUsd: 40,
        localBaseRateLkr: 42000,
        localBaseGuests: 2,
        localMaxGuests: 3,
        localExtraGuestRateLkr: 9000,
      }).success,
    ).toBe(true);

    expect(
      SiteSettingUpdateSchema.safeParse({
        sameDayCutoffHour: 9,
        directBookingEnabled: true,
        usdToLkrRate: 320,
      }).success,
    ).toBe(true);
  });
});
