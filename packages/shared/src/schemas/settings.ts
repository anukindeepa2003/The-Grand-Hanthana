import { z } from 'zod';

const HexColorSchema = z
  .string()
  .regex(/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/, 'Invalid hex color');

export const ThemeTokensSchema = z.object({
  surfaceCanvas: HexColorSchema,
  surfaceRaised: HexColorSchema,
  surfaceTint: HexColorSchema,
  surfaceInverse: HexColorSchema,
  accentPrimary: HexColorSchema,
  accentPrimaryHover: HexColorSchema,
  accentPrimaryPressed: HexColorSchema,
  accentOnDark: HexColorSchema,
  inkMuted: HexColorSchema,
  inkInverseMuted: HexColorSchema,
  borderSubtle: HexColorSchema,
  borderStrong: HexColorSchema,
  statusAvailable: HexColorSchema,
  statusPartial: HexColorSchema,
  statusUnavailable: HexColorSchema,
});

export type ThemeTokens = z.infer<typeof ThemeTokensSchema>;

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  surfaceCanvas: '#FAF8F4',
  surfaceRaised: '#FFFFFF',
  surfaceTint: '#E6ECE6',
  surfaceInverse: '#1B2B22',
  accentPrimary: '#9A6F44',
  accentPrimaryHover: '#805B36',
  accentPrimaryPressed: '#6B4B2C',
  accentOnDark: '#C7A274',
  inkMuted: '#5E6D64',
  inkInverseMuted: '#A9B7AE',
  borderSubtle: '#CFD7D1',
  borderStrong: '#7E8E84',
  statusAvailable: '#2E6F4E',
  statusPartial: '#B87D2B',
  statusUnavailable: '#A8443C',
};

const OptionalUrlOrEmpty = z.union([z.string().url(), z.literal('')]).optional();

export const SocialLinksSchema = z.object({
  facebook: OptionalUrlOrEmpty,
  instagram: OptionalUrlOrEmpty,
  tiktok: OptionalUrlOrEmpty,
  tripadvisor: OptionalUrlOrEmpty,
  bookingComPropertyUrl: OptionalUrlOrEmpty,
  airbnbUrl: OptionalUrlOrEmpty,
  expediaUrl: OptionalUrlOrEmpty,
});

export type SocialLinks = z.infer<typeof SocialLinksSchema>;

const TimeHhMmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM 24-hour time');

export const SiteSettingUpdateSchema = z
  .object({
    // Identity
    propertyName: z.string().trim().min(1).max(160),
    tagline: z.string().trim().min(1).max(300),
    address: z.string().trim().min(1).max(400),
    elevationLabel: z.string().trim().max(120),
    establishedYear: z.number().int().min(1800).max(2100),
    phoneLandline: z.string().trim().max(40),
    phoneMobile: z.string().trim().max(40),
    whatsappNumber: z.string().trim().max(40),
    email: z.string().trim().email(),
    googleMapsEmbedUrl: OptionalUrlOrEmpty,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    socialLinksJson: SocialLinksSchema,

    // Operations & Booking Rules
    timezone: z.string().trim().min(1).max(80),
    checkInTime: TimeHhMmSchema,
    checkOutTime: TimeHhMmSchema,
    sameDayCutoffHour: z.number().int().min(0).max(23),
    minNights: z.number().int().min(1).max(30),
    maxNights: z.number().int().min(1).max(90),
    pendingHoldHours: z.number().int().min(1).max(168),
    maxActivePendingPerGuest: z.number().int().min(1).max(20),
    includePendingInIcalExport: z.boolean(),
    icalPollIntervalMinutes: z.number().int().min(1).max(1440),
    turnstileSiteKey: z.string().trim().max(200).nullable(),
    turnstileSecret: z.string().trim().max(200).nullable(),

    // Dual-Toggle Controls
    directBookingEnabled: z.boolean(),
    otaLinksAdminEnabled: z.boolean(),
    otaFallbackEnabled: z.boolean(),
    otaFallbackFailureThreshold: z.number().int().min(1).max(50),

    // Pricing, Child & Currency Rules
    enableResidentTier: z.boolean(),
    usdToLkrRate: z.number().positive(),
    residentServiceChargePct: z.number().min(0).max(50),
    internationalServiceChargePct: z.number().min(0).max(50),
    freeChildMaxAge: z.number().int().min(0).max(17),
    childMealDiscountMaxAge: z.number().int().min(0).max(17),
    childMealDiscountPct: z.number().min(0).max(100),
    extraChildBedRateUsd: z.number().min(0),
    extraChildBedRateLkr: z.number().min(0),

    // Templates
    whatsappConfirmTemplate: z.string().min(1),
    whatsappDeclineTemplate: z.string().min(1),
    whatsappGuestInquiryTemplate: z.string().min(1),
    emailBookingReceivedSubject: z.string().min(1),
    emailBookingReceivedBody: z.string().min(1),
    emailBookingApprovedSubject: z.string().min(1),
    emailBookingApprovedBody: z.string().min(1),
    emailBookingDeclinedSubject: z.string().min(1),
    emailBookingDeclinedBody: z.string().min(1),

    // Theme & SEO
    themeTokensJson: ThemeTokensSchema,
    defaultMetaTitle: z.string().trim().min(1).max(160),
    defaultMetaDescription: z.string().trim().min(1).max(320),
    defaultOgImageId: z.string().trim().min(1).nullable(),
    ga4MeasurementId: z.string().trim().max(60).nullable(),
    gscVerificationToken: z.string().trim().max(200).nullable(),
  })
  .partial();

export type SiteSettingUpdate = z.infer<typeof SiteSettingUpdateSchema>;
