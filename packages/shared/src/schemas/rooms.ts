import { z } from 'zod';
import { isValidIsoDate } from '../dates';

export const AmenityItemSchema = z.object({
  iconKey: z.string().trim().min(1),
  label: z.string().trim().min(1),
});

export const RoomCategoryInputSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
    name: z.string().trim().min(2).max(120),
    badgeLabel: z.string().trim().min(1).max(40),
    shortDescription: z.string().trim().min(1).max(400),
    fullDescription: z.string().trim().min(1),
    sizeSqm: z.number().int().positive(),
    bedConfig: z.string().trim().min(1).max(120),
    viewLabel: z.string().trim().min(1).max(120),
    amenitiesJson: z.array(AmenityItemSchema),
    includedPerksJson: z.array(z.string().trim().min(1)),

    intlBaseRateUsd: z.number().nonnegative(),
    intlBaseGuests: z.number().int().min(1).max(20),
    intlMaxGuests: z.number().int().min(1).max(20),
    intlExtraGuestRateUsd: z.number().nonnegative(),
    intlDefaultMealPlanId: z.string().min(1).nullable().optional(),

    localBaseRateLkr: z.number().nonnegative(),
    localBaseGuests: z.number().int().min(1).max(20),
    localMaxGuests: z.number().int().min(1).max(20),
    localExtraGuestRateLkr: z.number().nonnegative(),
    localDefaultMealPlanId: z.string().min(1).nullable().optional(),

    bookingComUrl: z.union([z.string().url(), z.literal('')]).nullable().optional(),
    otaToggleEnabled: z.boolean().default(true),
    featuredImageId: z.string().min(1).nullable().optional(),
    galleryImageIds: z.array(z.string().min(1)).default([]),
    sortOrder: z.number().int().nonnegative().default(0),
    isPublished: z.boolean().default(true),
    metaTitle: z.string().trim().max(160).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
  })
  .refine((data) => data.intlMaxGuests >= data.intlBaseGuests, {
    message: 'intlMaxGuests must be >= intlBaseGuests',
    path: ['intlMaxGuests'],
  })
  .refine((data) => data.localMaxGuests >= data.localBaseGuests, {
    message: 'localMaxGuests must be >= localBaseGuests',
    path: ['localMaxGuests'],
  });

export type RoomCategoryInput = z.infer<typeof RoomCategoryInputSchema>;

export const RoomUnitInputSchema = z.object({
  unitCode: z.string().trim().min(1).max(40),
  displayName: z.string().trim().min(1).max(120),
  floorLabel: z.string().trim().max(60).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().default(true),
  directBookingPaused: z.boolean().default(false),
});

export type RoomUnitInput = z.infer<typeof RoomUnitInputSchema>;

const IsoDateField = z
  .string()
  .refine(isValidIsoDate, 'Expected valid YYYY-MM-DD calendar date');

export const RateOverrideInputSchema = z
  .object({
    categoryId: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    startDate: IsoDateField,
    endDate: IsoDateField,
    tier: z.enum(['INTERNATIONAL', 'RESIDENT']),
    nightlyRate: z.number().nonnegative(),
    extraGuestRate: z.number().nonnegative().nullable().optional(),
    minNights: z.number().int().min(1).max(30).nullable().optional(),
    priority: z.number().int().default(0),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'endDate must be after startDate',
    path: ['endDate'],
  });

export type RateOverrideInput = z.infer<typeof RateOverrideInputSchema>;
