import { z } from 'zod';
import { isValidIsoDate } from '../dates';

export const IsoDateSchema = z
  .string()
  .refine(isValidIsoDate, 'Expected valid YYYY-MM-DD calendar date');

export const CountryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'Expected ISO-2 country code');

export const MealPlanCodeSchema = z.enum(['RO', 'BB', 'HB', 'FB']);

export const RoomSelectionSchema = z.object({
  roomCategoryId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20),
});

export const RoomAllocationGuestSchema = z.object({
  roomCategoryId: z.string().trim().min(1),
  assignedAdults: z.number().int().min(0).max(40),
  assignedChildren: z.number().int().min(0).max(20).default(0),
  assignedInfants: z.number().int().min(0).max(10).default(0),
});

export type RoomAllocationGuest = z.infer<typeof RoomAllocationGuestSchema>;

export const ExtraSelectionSchema = z.object({
  extraServiceId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  isReturnTrip: z.boolean().default(false),
  scheduledDate: IsoDateSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

const QuoteBaseSchema = z.object({
  checkInDate: IsoDateSchema,
  checkOutDate: IsoDateSchema,
  countryCode: CountryCodeSchema,
  adults: z.number().int().min(1).max(40),
  children: z.number().int().min(0).max(20).default(0),
  infants: z.number().int().min(0).max(10).default(0),
  rooms: z.array(RoomSelectionSchema).min(1),
  roomAllocations: z.array(RoomAllocationGuestSchema).min(1).optional(),
  mealPlanCode: MealPlanCodeSchema.optional(),
  mealPlanId: z.string().trim().min(1).optional(),
  promoCode: z.string().trim().max(60).optional(),
  extras: z.array(ExtraSelectionSchema).default([]),
});

export const QuoteRequestSchema = QuoteBaseSchema.refine(
  (data) => data.checkOutDate > data.checkInDate,
  {
    message: 'checkOutDate must be after checkInDate',
    path: ['checkOutDate'],
  },
);

export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

export const CreateBookingSchema = QuoteBaseSchema.extend({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  whatsappNumber: z.string().trim().min(5).max(32),
  arrivalTimeNote: z.string().trim().max(200).optional(),
  specialRequests: z.string().trim().max(2000).optional(),
  acceptedTerms: z.literal(true),
  honeypot: z.string().max(0, 'Bot submission rejected').optional(),
  formStartedAt: z.number().int().positive().optional(),
  turnstileToken: z.string().trim().optional(),
}).refine((data) => data.checkOutDate > data.checkInDate, {
  message: 'checkOutDate must be after checkInDate',
  path: ['checkOutDate'],
});

export type CreateBooking = z.infer<typeof CreateBookingSchema>;

export const CreateEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(4000),
  honeypot: z.string().max(0, 'Bot submission rejected').optional(),
});

export type CreateEnquiry = z.infer<typeof CreateEnquirySchema>;
