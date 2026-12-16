import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import {
  CountryCodeSchema,
  CreateBookingSchema,
  ExtraSelectionSchema,
  IsoDateSchema,
  MealPlanCodeSchema,
  type QuoteRequest,
  RoomAllocationGuestSchema,
  RoomSelectionSchema,
  diffNights,
  getTodayInTimezone,
  isValidIsoDate,
  rangesOverlap,
} from '@hanthana/shared';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  BookingSource,
  BookingStatus,
  DisplayCurrency,
  Prisma,
  RoomBlockSource,
} from '@prisma/client';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import {
  buildRoomSummaryFromAllocations,
  type EmailSendResult,
  formatBookingTotal,
  NotificationsService,
  type WhatsAppBookingContext,
} from '../notifications/notifications.service';
import { PricingService } from '../pricing/pricing.service';
import type { BookingQuote, QuotedRoomLine } from '../pricing/pricing.types';
import {
  isPrismaErrorCode,
  parseOrThrow,
  toIsoDateString,
  toUtcCalendarDate,
} from '../rooms/rooms.service';

export class TooManyRequestsException extends HttpException {
  constructor(message = 'Too many active booking requests') {
    super(message, HttpStatus.TOO_MANY_REQUESTS);
    this.name = 'TooManyRequestsException';
  }
}

export interface BookingConfigReader {
  get(key: string): string | undefined;
}

const BOOKING_REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MIN_FORM_FILL_MS = 2000;

const BookingStatusFilterSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
  'CHECKED_IN',
  'CHECKED_OUT',
]);

const BookingSourceFilterSchema = z.enum([
  'DIRECT_WEBSITE',
  'MANUAL_ADMIN',
  'BOOKING_COM',
  'AIRBNB',
  'EXPEDIA',
  'OTHER',
]);

const AdminBookingListQuerySchema = z.object({
  status: BookingStatusFilterSchema.optional(),
  source: BookingSourceFilterSchema.optional(),
  from: IsoDateSchema.optional(),
  to: IsoDateSchema.optional(),
  hasSyncConflict: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const ManualBookingSchema = z
  .object({
    checkInDate: IsoDateSchema,
    checkOutDate: IsoDateSchema,
    countryCode: CountryCodeSchema.default('LK'),
    adults: z.number().int().min(1).max(40),
    children: z.number().int().min(0).max(20).default(0),
    infants: z.number().int().min(0).max(10).default(0),
    rooms: z.array(RoomSelectionSchema).min(1),
    roomAllocations: z.array(RoomAllocationGuestSchema).min(1).optional(),
    preferredUnitIds: z.array(z.string().trim().min(1)).optional(),
    mealPlanCode: MealPlanCodeSchema.optional(),
    mealPlanId: z.string().trim().min(1).optional(),
    promoCode: z.string().trim().max(60).optional(),
    extras: z.array(ExtraSelectionSchema).default([]),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160).optional(),
    whatsappNumber: z.string().trim().min(5).max(32),
    source: BookingSourceFilterSchema.default('MANUAL_ADMIN'),
    status: z.enum(['CONFIRMED', 'PENDING']).default('CONFIRMED'),
    externalRef: z.string().trim().max(120).optional(),
    arrivalTimeNote: z.string().trim().max(200).optional(),
    specialRequests: z.string().trim().max(2000).optional(),
    adminInternalNotes: z.string().trim().max(4000).optional(),
    manualPriceOverrideAmount: z.number().nonnegative().nullable().optional(),
    manualPriceOverrideReason: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => data.checkOutDate > data.checkInDate, {
    message: 'checkOutDate must be after checkInDate',
    path: ['checkOutDate'],
  });

const ReasonOptionalSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
    declineReason: z.string().trim().max(500).optional(),
    cancellationReason: z.string().trim().max(500).optional(),
  })
  .optional();

const UpdateAdminBookingSchema = z
  .object({
    checkInDate: IsoDateSchema.optional(),
    checkOutDate: IsoDateSchema.optional(),
    adults: z.number().int().min(1).max(40).optional(),
    children: z.number().int().min(0).max(20).optional(),
    infants: z.number().int().min(0).max(10).optional(),
    roomUnitAssignments: z
      .array(
        z.object({
          allocationId: z.string().trim().min(1).optional(),
          roomUnitId: z.string().trim().min(1),
        }),
      )
      .min(1)
      .optional(),
    status: z.enum(['CHECKED_IN', 'CHECKED_OUT']).optional(),
    hasSyncConflict: z.boolean().optional(),
    adminInternalNotes: z.string().trim().max(4000).nullable().optional(),
    specialRequests: z.string().trim().max(2000).nullable().optional(),
    arrivalTimeNote: z.string().trim().max(200).nullable().optional(),
    manualPriceOverrideAmount: z.number().nonnegative().nullable().optional(),
    manualPriceOverrideReason: z.string().trim().max(500).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const AdminBlockListQuerySchema = z.object({
  roomUnitId: z.string().trim().min(1).optional(),
  source: z.enum(['MANUAL_ADMIN', 'ICAL_IMPORT']).optional(),
  from: IsoDateSchema.optional(),
  to: IsoDateSchema.optional(),
});

const CreateManualBlockSchema = z
  .object({
    roomUnitId: z.string().trim().min(1),
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
    channelName: z.string().trim().min(1).max(100).default('Manual Block'),
    summary: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .default('Maintenance / Admin Block'),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'endDate must be after startDate',
    path: ['endDate'],
  });

const PromoteBlockSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).optional(),
  whatsappNumber: z.string().trim().min(5).max(32),
  countryCode: CountryCodeSchema.default('LK'),
  adults: z.number().int().min(1).max(40).default(2),
  children: z.number().int().min(0).max(20).default(0),
  infants: z.number().int().min(0).max(10).default(0),
  externalRef: z.string().trim().max(120).optional(),
  specialRequests: z.string().trim().max(2000).optional(),
  adminInternalNotes: z.string().trim().max(4000).optional(),
  manualPriceOverrideAmount: z.number().nonnegative().nullable().optional(),
  manualPriceOverrideReason: z.string().trim().max(500).nullable().optional(),
});

const GuestListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const BOOKING_INCLUDE = {
  guest: true,
  mealPlan: true,
  promoCode: true,
  approvedBy: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  linkedRoomBlock: true,
  allocations: {
    include: {
      roomCategory: true,
      roomUnit: true,
    },
  },
  extras: {
    include: {
      extraService: true,
    },
  },
} as const;

type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof BOOKING_INCLUDE;
}>;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeWhatsapp(phone: string): string {
  return phone.trim().replace(/[\s()-]/g, '');
}

function mapChannelNameToBookingSource(channelName: string): BookingSource {
  const upper = channelName.toUpperCase();
  if (upper.includes('BOOKING')) {
    return 'BOOKING_COM';
  }
  if (upper.includes('AIRBNB')) {
    return 'AIRBNB';
  }
  if (upper.includes('EXPEDIA')) {
    return 'EXPEDIA';
  }
  return 'OTHER';
}

function timingSafeTokenMatch(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length === actualBuf.length) {
    return timingSafeEqual(expectedBuf, actualBuf);
  }
  // Hash both sides so length mismatches never skip timingSafeEqual
  const expectedDigest = createHash('sha256').update(expectedBuf).digest();
  const actualDigest = createHash('sha256').update(actualBuf).digest();
  timingSafeEqual(expectedDigest, actualDigest);
  return false;
}

function buildRoomSummaryFromQuote(rooms: QuotedRoomLine[]): string {
  const counts = new Map<string, { name: string; count: number }>();
  for (const room of rooms) {
    const entry = counts.get(room.roomCategoryId);
    if (entry) {
      entry.count += 1;
    } else {
      counts.set(room.roomCategoryId, { name: room.categoryName, count: 1 });
    }
  }
  return Array.from(counts.values())
    .map((entry) => `${entry.count}x ${entry.name}`)
    .join(', ');
}

function buildAllocationCreateRows(
  quoteRooms: QuotedRoomLine[],
  unitsByCategory: Map<string, string[]>,
) {
  const categoryOffset = new Map<string, number>();
  return quoteRooms.map((roomLine) => {
    const idx = categoryOffset.get(roomLine.roomCategoryId) ?? 0;
    categoryOffset.set(roomLine.roomCategoryId, idx + 1);
    const unitId = unitsByCategory.get(roomLine.roomCategoryId)![idx];
    return {
      roomCategoryId: roomLine.roomCategoryId,
      roomUnitId: unitId,
      assignedAdults: roomLine.assignedAdults,
      assignedChildren: roomLine.assignedChildren,
      assignedInfants: roomLine.assignedInfants,
      nightlyBreakdownJson:
        roomLine.nightlyBreakdown as unknown as Prisma.InputJsonValue,
      lineTotal: roomLine.lineTotal,
    };
  });
}

function buildExtraCreateRows(quoteExtras: BookingQuote['extras']) {
  return quoteExtras.map((extra) => ({
    extraServiceId: extra.extraServiceId,
    quantity: extra.quantity,
    isReturnTrip: extra.isReturnTrip,
    scheduledDate: extra.scheduledDate
      ? toUtcCalendarDate(extra.scheduledDate)
      : null,
    notes: extra.notes,
    unitPriceSnapshot: extra.unitPrice,
    lineTotal: extra.lineTotal,
  }));
}

function toQuoteRequest(parsed: {
  checkInDate: string;
  checkOutDate: string;
  countryCode: string;
  adults: number;
  children: number;
  infants: number;
  rooms: QuoteRequest['rooms'];
  roomAllocations?: QuoteRequest['roomAllocations'];
  mealPlanCode?: QuoteRequest['mealPlanCode'];
  mealPlanId?: string;
  promoCode?: string;
  extras: QuoteRequest['extras'];
}): QuoteRequest {
  return {
    checkInDate: parsed.checkInDate,
    checkOutDate: parsed.checkOutDate,
    countryCode: parsed.countryCode,
    adults: parsed.adults,
    children: parsed.children,
    infants: parsed.infants,
    rooms: parsed.rooms,
    roomAllocations: parsed.roomAllocations,
    mealPlanCode: parsed.mealPlanCode,
    mealPlanId: parsed.mealPlanId,
    promoCode: parsed.promoCode,
    extras: parsed.extras,
  };
}

function assertOverrideReasonIfAmountSet(
  amount: number | null | undefined,
  reason: string | null | undefined,
): void {
  if (amount !== undefined && amount !== null) {
    if (!reason || reason.trim().length === 0) {
      throw new BadRequestException(
        'manualPriceOverrideReason is required when setting manualPriceOverrideAmount',
      );
    }
  }
}

function serializeBooking(booking: BookingWithRelations) {
  const effectiveTotal = Number(
    booking.manualPriceOverrideAmount ?? booking.totalAmount,
  );
  return {
    ...booking,
    checkInDate: toIsoDateString(booking.checkInDate),
    checkOutDate: toIsoDateString(booking.checkOutDate),
    subtotalRooms: Number(booking.subtotalRooms),
    subtotalExtraGuests: Number(booking.subtotalExtraGuests),
    subtotalMeals: Number(booking.subtotalMeals),
    subtotalExtras: Number(booking.subtotalExtras),
    discountAmount: Number(booking.discountAmount),
    serviceChargeAmount: Number(booking.serviceChargeAmount),
    totalAmount: Number(booking.totalAmount),
    exchangeRateUsed: Number(booking.exchangeRateUsed),
    manualPriceOverrideAmount:
      booking.manualPriceOverrideAmount !== null &&
      booking.manualPriceOverrideAmount !== undefined
        ? Number(booking.manualPriceOverrideAmount)
        : null,
    effectiveTotal,
    allocations: (booking.allocations ?? []).map((alloc) => ({
      ...alloc,
      lineTotal: Number(alloc.lineTotal),
    })),
    extras: (booking.extras ?? []).map((extra) => ({
      ...extra,
      scheduledDate: extra.scheduledDate
        ? toIsoDateString(extra.scheduledDate)
        : null,
      unitPriceSnapshot: Number(extra.unitPriceSnapshot),
      lineTotal: Number(extra.lineTotal),
    })),
  };
}

@Injectable()
export class BookingsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AvailabilityService)
    private readonly availability: AvailabilityService,
    @Inject(PricingService) private readonly pricing: PricingService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(EncryptionService) private readonly encryption: EncryptionService,
    @Optional()
    @Inject(ConfigService)
    private readonly configService?: BookingConfigReader,
  ) {}

  private buildStatusUrl(bookingRef: string, guestStatusToken: string): string {
    const baseUrl = (
      this.configService?.get('PUBLIC_SITE_URL') ??
      process.env.PUBLIC_SITE_URL ??
      'http://localhost:3000'
    )
      .trim()
      .replace(/\/+$/, '');
    return `${baseUrl}/booking/${encodeURIComponent(bookingRef)}?token=${encodeURIComponent(guestStatusToken)}`;
  }

  private async getSiteSettingOrThrow() {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }
    return setting;
  }

  private assertAntiBotTiming(input: unknown, formStartedAt?: number, now: Date = new Date()): void {
    if (
      input &&
      typeof input === 'object' &&
      'formFillMs' in input &&
      (input as Record<string, unknown>).formFillMs !== undefined
    ) {
      const rawFillMs = (input as Record<string, unknown>).formFillMs;
      if (
        typeof rawFillMs !== 'number' ||
        !Number.isFinite(rawFillMs) ||
        rawFillMs < MIN_FORM_FILL_MS
      ) {
        throw new BadRequestException(
          'Form was submitted too quickly; please review your booking details.',
        );
      }
    }

    if (formStartedAt !== undefined) {
      const elapsedMs = now.getTime() - formStartedAt;
      if (elapsedMs < MIN_FORM_FILL_MS) {
        throw new BadRequestException(
          'Form was submitted too quickly; please review your booking details.',
        );
      }
    }
  }

  private async verifyTurnstileIfConfigured(
    setting: {
      turnstileSiteKey: string | null;
      turnstileSecretEncrypted: string | null;
    },
    turnstileToken?: string,
    clientIp?: string,
  ): Promise<void> {
    if (!setting.turnstileSiteKey || !setting.turnstileSecretEncrypted) {
      return;
    }

    if (!turnstileToken || turnstileToken.trim().length === 0) {
      throw new BadRequestException('CAPTCHA verification is required');
    }

    let secret: string;
    try {
      secret = this.encryption.decrypt(setting.turnstileSecretEncrypted);
    } catch {
      throw new BadRequestException('Security verification configuration invalid');
    }

    try {
      const body = new URLSearchParams({
        secret,
        response: turnstileToken.trim(),
        ...(clientIp ? { remoteip: clientIp } : {}),
      });
      const response = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!response.ok) {
        throw new BadRequestException('Security verification failed');
      }
      const data = (await response.json()) as { success?: boolean };
      if (!data.success) {
        throw new BadRequestException('Security verification failed');
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Security verification failed');
    }
  }

  private async enforcePendingHoldLimit(
    email: string,
    whatsapp: string,
    maxActivePendingPerGuest: number,
    now: Date,
  ): Promise<void> {
    const normalizedEmail = normalizeEmail(email);
    const normalizedWhatsapp = normalizeWhatsapp(whatsapp);
    const digits = normalizedWhatsapp.replace(/\D/g, '');

    const whatsappVariants = Array.from(
      new Set(
        [
          normalizedWhatsapp,
          digits,
          digits ? `+${digits}` : '',
        ].filter((val) => val.length > 0),
      ),
    );

    const activePendingCount = await this.prisma.booking.count({
      where: {
        status: 'PENDING',
        holdExpiresAt: { gt: now },
        guest: {
          OR: [
            { email: { equals: normalizedEmail, mode: 'insensitive' } },
            ...(whatsappVariants.length > 0
              ? [{ whatsappNumber: { in: whatsappVariants } }]
              : []),
          ],
        },
      },
    });

    if (activePendingCount >= maxActivePendingPerGuest) {
      throw new TooManyRequestsException(
        `Maximum of ${maxActivePendingPerGuest} active provisional booking holds reached for this guest`,
      );
    }
  }

  private async lockBookingRowForUpdate(
    tx: Prisma.TransactionClient,
    id: string,
  ): Promise<void> {
    await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE
    `;
  }

  private async lockCategoryUnitsForUpdate(
    tx: Prisma.TransactionClient,
    categoryIds: string[],
    onlyDirectBookable: boolean,
  ): Promise<void> {
    const sortedCategoryIds = Array.from(new Set(categoryIds)).sort();
    if (sortedCategoryIds.length === 0) {
      return;
    }
    if (onlyDirectBookable) {
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "RoomUnit"
        WHERE "categoryId" = ANY(${sortedCategoryIds}::text[])
          AND "isActive" = true
          AND "directBookingPaused" = false
        ORDER BY id
        FOR UPDATE
      `;
      return;
    }

    await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "RoomUnit"
      WHERE "categoryId" = ANY(${sortedCategoryIds}::text[])
        AND "isActive" = true
      ORDER BY id
      FOR UPDATE
    `;
  }

  private async generateUniqueBookingRef(
    tx: Prisma.TransactionClient,
    timezone: string,
    now: Date,
  ): Promise<string> {
    const year = getTodayInTimezone(timezone, now).date.slice(0, 4);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      let suffix = '';
      for (let i = 0; i < 4; i += 1) {
        suffix += BOOKING_REF_ALPHABET[randomInt(0, BOOKING_REF_ALPHABET.length)];
      }
      const candidate = `GH-${year}-${suffix}`;
      const existing = await tx.booking.findUnique({
        where: { bookingRef: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }
    throw new ConflictException('Unable to allocate unique booking reference');
  }

  private async upsertGuestInTx(
    tx: Prisma.TransactionClient,
    params: {
      fullName: string;
      email?: string;
      countryCode: string;
      whatsappNumber: string;
    },
  ) {
    const normalizedWhatsapp = normalizeWhatsapp(params.whatsappNumber);
    const normalizedEmail = params.email ? normalizeEmail(params.email) : '';

    if (normalizedEmail.length > 0) {
      const existing = await tx.guest.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        return tx.guest.update({
          where: { id: existing.id },
          data: {
            fullName: params.fullName.trim(),
            email: normalizedEmail,
            countryCode: params.countryCode.toUpperCase(),
            whatsappNumber: normalizedWhatsapp,
          },
        });
      }
    }

    return tx.guest.create({
      data: {
        fullName: params.fullName.trim(),
        email: normalizedEmail,
        countryCode: params.countryCode.toUpperCase(),
        whatsappNumber: normalizedWhatsapp,
      },
    });
  }

  private async incrementPromoInTx(
    tx: Prisma.TransactionClient,
    promoId: string,
  ): Promise<void> {
    const updated = await tx.promoCode.update({
      where: { id: promoId },
      data: { usedCount: { increment: 1 } },
    });
    if (
      !updated.isActive ||
      (updated.maxUses !== null &&
        updated.maxUses !== undefined &&
        updated.usedCount > updated.maxUses)
    ) {
      throw new ConflictException('Promo code usage limit reached');
    }
  }

  private async decrementPromoInTx(
    tx: Prisma.TransactionClient,
    promoId: string | null | undefined,
  ): Promise<void> {
    if (!promoId) {
      return;
    }
    await tx.promoCode.updateMany({
      where: {
        id: promoId,
        usedCount: { gt: 0 },
      },
      data: {
        usedCount: { decrement: 1 },
      },
    });
  }

  private async safeSendEmail(
    ...args: Parameters<NotificationsService['sendBookingEmail']>
  ): Promise<EmailSendResult> {
    try {
      return await this.notifications.sendBookingEmail(...args);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { sent: false, error: message };
    }
  }

  private async safeBuildWhatsAppLink(
    context: WhatsAppBookingContext,
    templateKey: 'confirm' | 'decline' | 'guestInquiry',
  ): Promise<string | null> {
    try {
      return await this.notifications.buildBookingWhatsAppLink(
        context,
        templateKey,
      );
    } catch {
      return null;
    }
  }

  private toWhatsAppContext(booking: BookingWithRelations): WhatsAppBookingContext {
    const statusUrl = this.buildStatusUrl(
      booking.bookingRef,
      booking.guestStatusToken,
    );
    const effectiveTotal =
      booking.manualPriceOverrideAmount ?? booking.totalAmount;

    return {
      bookingRef: booking.bookingRef,
      guestName: booking.guest?.fullName ?? 'Guest',
      guestWhatsapp: booking.guest?.whatsappNumber ?? '',
      roomSummary: buildRoomSummaryFromAllocations(booking.allocations ?? []),
      checkInDate: toIsoDateString(booking.checkInDate),
      checkOutDate: toIsoDateString(booking.checkOutDate),
      nights: booking.nights,
      totalFormatted: formatBookingTotal(
        effectiveTotal,
        booking.displayCurrency,
      ),
      statusUrl,
    };
  }

  private toEmailContext(
    booking: BookingWithRelations,
    waContext: WhatsAppBookingContext,
    extra: { declineReason?: string } = {},
  ) {
    return {
      bookingRef: booking.bookingRef,
      guestName: booking.guest?.fullName ?? 'Guest',
      guestEmail: booking.guest?.email ?? undefined,
      guestWhatsapp: booking.guest?.whatsappNumber ?? undefined,
      roomSummary: waContext.roomSummary,
      mealPlanName: booking.mealPlan?.name ?? 'Room Only',
      checkInDate: waContext.checkInDate,
      checkOutDate: waContext.checkOutDate,
      nights: booking.nights,
      totalFormatted: waContext.totalFormatted,
      statusUrl: waContext.statusUrl,
      ...extra,
    };
  }

  // ============================================================================
  // Public Booking Endpoints
  // ============================================================================

  async createBooking(
    input: unknown,
    clientIp?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const parsed = parseOrThrow(CreateBookingSchema, input);
    this.assertAntiBotTiming(input, parsed.formStartedAt, now);

    const setting = await this.getSiteSettingOrThrow();
    if (!setting.directBookingEnabled) {
      throw new ServiceUnavailableException(
        'Direct bookings are temporarily paused. Please contact us via WhatsApp or Booking.com.',
      );
    }

    await this.verifyTurnstileIfConfigured(
      setting,
      parsed.turnstileToken,
      clientIp,
    );

    await this.enforcePendingHoldLimit(
      parsed.email,
      parsed.whatsappNumber,
      setting.maxActivePendingPerGuest,
      now,
    );

    const quote: BookingQuote = await this.pricing.calculateQuote(
      toQuoteRequest(parsed),
      { now },
    );

    const requestedByCategory = new Map<string, number>();
    for (const roomLine of quote.rooms) {
      requestedByCategory.set(
        roomLine.roomCategoryId,
        (requestedByCategory.get(roomLine.roomCategoryId) ?? 0) + 1,
      );
    }
    const categoryIds = Array.from(requestedByCategory.keys()).sort();
    const holdExpiresAt = new Date(
      now.getTime() + setting.pendingHoldHours * 3_600_000,
    );

    const createdBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockCategoryUnitsForUpdate(tx, categoryIds, true);

      const unitsByCategory = new Map<string, string[]>();
      for (const categoryId of categoryIds) {
        const needed = requestedByCategory.get(categoryId) ?? 0;
        const freeUnits = await this.availability.findContinuouslyFreeUnits(
          categoryId,
          quote.checkInDate,
          quote.checkOutDate,
          { tx, now },
        );
        if (freeUnits.length < needed) {
          const catName =
            quote.rooms.find((r) => r.roomCategoryId === categoryId)
              ?.categoryName ?? categoryId;
          throw new ConflictException(
            `Not enough continuously available units for ${catName} on the selected dates`,
          );
        }
        unitsByCategory.set(
          categoryId,
          freeUnits.slice(0, needed).map((u) => u.id),
        );
      }

      const allocationRows = buildAllocationCreateRows(
        quote.rooms,
        unitsByCategory,
      );

      const guest = await this.upsertGuestInTx(tx, {
        fullName: parsed.fullName,
        email: parsed.email,
        countryCode: quote.countryCode,
        whatsappNumber: parsed.whatsappNumber,
      });

      const bookingRef = await this.generateUniqueBookingRef(
        tx,
        setting.timezone,
        now,
      );
      const guestStatusToken = randomBytes(32).toString('hex');

      if (quote.promo) {
        await this.incrementPromoInTx(tx, quote.promo.id);
      }

      return tx.booking.create({
        data: {
          bookingRef,
          guestStatusToken,
          guestId: guest.id,
          source: 'DIRECT_WEBSITE',
          status: 'PENDING',
          hasSyncConflict: false,
          checkInDate: toUtcCalendarDate(quote.checkInDate),
          checkOutDate: toUtcCalendarDate(quote.checkOutDate),
          nights: quote.nights,
          adults: quote.adults,
          children: quote.children,
          infants: quote.infants,
          countryCode: quote.countryCode,
          pricingTier: quote.pricingTier,
          displayCurrency: quote.displayCurrency,
          mealPlanId: quote.meals.selectedMealPlanId,
          promoCodeId: quote.promo?.id ?? null,
          specialRequests: parsed.specialRequests?.trim() || null,
          arrivalTimeNote: parsed.arrivalTimeNote?.trim() || null,
          subtotalRooms: quote.subtotalRooms,
          subtotalExtraGuests: quote.subtotalExtraGuests,
          subtotalMeals: quote.subtotalMeals,
          subtotalExtras: quote.subtotalExtras,
          discountAmount: quote.discountAmount,
          serviceChargeAmount: quote.serviceChargeAmount,
          totalAmount: quote.totalAmount,
          exchangeRateUsed: quote.exchangeRateUsed,
          priceBreakdownJson: quote as unknown as Prisma.InputJsonValue,
          holdExpiresAt,
          allocations: {
            create: allocationRows,
          },
          extras: {
            create: buildExtraCreateRows(quote.extras),
          },
        },
        include: BOOKING_INCLUDE,
      });
    });

    const statusUrl = this.buildStatusUrl(
      createdBooking.bookingRef,
      createdBooking.guestStatusToken,
    );
    const roomSummary = buildRoomSummaryFromQuote(quote.rooms);
    const totalFormatted = formatBookingTotal(
      quote.totalAmount,
      quote.displayCurrency,
    );

    const notificationContext = {
      bookingRef: createdBooking.bookingRef,
      guestName: parsed.fullName.trim(),
      guestEmail: normalizeEmail(parsed.email),
      guestWhatsapp: normalizeWhatsapp(parsed.whatsappNumber),
      roomSummary,
      mealPlanName: quote.meals.selectedMealPlanName ?? 'Room Only',
      checkInDate: quote.checkInDate,
      checkOutDate: quote.checkOutDate,
      nights: quote.nights,
      totalFormatted,
      statusUrl,
      holdHours: setting.pendingHoldHours,
      holdExpiresAt,
      arrivalTimeNote: createdBooking.arrivalTimeNote,
      specialRequests: createdBooking.specialRequests,
    };

    const [, , guestWhatsappLink] = await Promise.all([
      this.safeSendEmail('RECEIVED_GUEST', notificationContext),
      this.safeSendEmail('RECEIVED_STAFF', notificationContext),
      this.safeBuildWhatsAppLink(
        {
          bookingRef: createdBooking.bookingRef,
          guestName: parsed.fullName.trim(),
          guestWhatsapp: normalizeWhatsapp(parsed.whatsappNumber),
          roomSummary,
          checkInDate: quote.checkInDate,
          checkOutDate: quote.checkOutDate,
          nights: quote.nights,
          totalFormatted,
          statusUrl,
        },
        'guestInquiry',
      ),
    ]);

    await this.auditLog.record({
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: createdBooking.id,
      after: {
        bookingRef: createdBooking.bookingRef,
        status: createdBooking.status,
        totalAmount: quote.totalAmount,
        displayCurrency: quote.displayCurrency,
      },
      ipAddress: clientIp,
    });

    return {
      bookingRef: createdBooking.bookingRef,
      guestStatusToken: createdBooking.guestStatusToken,
      statusUrl,
      holdExpiresAt,
      summary: {
        status: createdBooking.status,
        checkInDate: quote.checkInDate,
        checkOutDate: quote.checkOutDate,
        nights: quote.nights,
        adults: quote.adults,
        children: quote.children,
        infants: quote.infants,
        pricingTier: quote.pricingTier,
        displayCurrency: quote.displayCurrency,
        totalAmount: quote.totalAmount,
        totalFormatted,
        roomSummary,
        quote,
      },
      guestWhatsappLink,
    };
  }

  async getGuestBookingStatus(
    bookingRef: string,
    token: string | undefined,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const normalizedRef = bookingRef.trim().toUpperCase();
    if (!normalizedRef || typeof token !== 'string' || token.trim().length === 0) {
      throw new NotFoundException('Booking not found');
    }

    const booking = await this.prisma.booking.findUnique({
      where: { bookingRef: normalizedRef },
      include: BOOKING_INCLUDE,
    });

    if (
      !booking ||
      !timingSafeTokenMatch(booking.guestStatusToken, token.trim())
    ) {
      throw new NotFoundException('Booking not found');
    }

    const setting = await this.getSiteSettingOrThrow();
    const statusUrl = this.buildStatusUrl(
      booking.bookingRef,
      booking.guestStatusToken,
    );
    const roomSummary = buildRoomSummaryFromAllocations(booking.allocations ?? []);
    const effectiveTotal = Number(
      booking.manualPriceOverrideAmount ?? booking.totalAmount,
    );
    const totalFormatted = formatBookingTotal(
      effectiveTotal,
      booking.displayCurrency,
    );

    const guestWhatsappLink = await this.safeBuildWhatsAppLink(
      {
        bookingRef: booking.bookingRef,
        guestName: booking.guest?.fullName ?? 'Guest',
        guestWhatsapp: booking.guest?.whatsappNumber ?? '',
        roomSummary,
        checkInDate: toIsoDateString(booking.checkInDate),
        checkOutDate: toIsoDateString(booking.checkOutDate),
        nights: booking.nights,
        totalFormatted,
        statusUrl,
      },
      'guestInquiry',
    );

    const holdExpiresAt = booking.holdExpiresAt
      ? new Date(booking.holdExpiresAt)
      : null;
    const holdRemainingMs =
      booking.status === 'PENDING' && holdExpiresAt
        ? Math.max(0, holdExpiresAt.getTime() - now.getTime())
        : null;

    return {
      bookingRef: booking.bookingRef,
      status: booking.status,
      source: booking.source,
      checkInDate: toIsoDateString(booking.checkInDate),
      checkOutDate: toIsoDateString(booking.checkOutDate),
      nights: booking.nights,
      adults: booking.adults,
      children: booking.children,
      infants: booking.infants,
      pricingTier: booking.pricingTier,
      displayCurrency: booking.displayCurrency,
      holdExpiresAt,
      holdRemainingMs,
      approvedAt: booking.approvedAt,
      cancelledAt: booking.cancelledAt,
      cancellationReason: booking.cancellationReason,
      specialRequests: booking.specialRequests,
      arrivalTimeNote: booking.arrivalTimeNote,
      guest: {
        fullName: booking.guest?.fullName ?? 'Guest',
        countryCode: booking.guest?.countryCode ?? booking.countryCode,
      },
      rooms: (booking.allocations ?? []).map((alloc) => ({
        roomCategoryId: alloc.roomCategoryId,
        categoryName: alloc.roomCategory?.name ?? '',
        categorySlug: alloc.roomCategory?.slug ?? '',
        unitDisplayName: alloc.roomUnit?.displayName ?? '',
        unitCode: alloc.roomUnit?.unitCode ?? '',
        assignedAdults: alloc.assignedAdults,
        assignedChildren: alloc.assignedChildren,
        assignedInfants: alloc.assignedInfants,
        lineTotal: Number(alloc.lineTotal),
      })),
      extras: (booking.extras ?? []).map((extra) => ({
        extraServiceId: extra.extraServiceId,
        name: extra.extraService?.name ?? '',
        category: extra.extraService?.category ?? null,
        pricingMode: extra.extraService?.pricingMode ?? null,
        quantity: extra.quantity,
        isReturnTrip: extra.isReturnTrip,
        scheduledDate: extra.scheduledDate
          ? toIsoDateString(extra.scheduledDate)
          : null,
        notes: extra.notes,
        unitPriceSnapshot: Number(extra.unitPriceSnapshot),
        lineTotal: Number(extra.lineTotal),
      })),
      breakdown: {
        subtotalRooms: Number(booking.subtotalRooms),
        subtotalExtraGuests: Number(booking.subtotalExtraGuests),
        subtotalMeals: Number(booking.subtotalMeals),
        subtotalExtras: Number(booking.subtotalExtras),
        discountAmount: Number(booking.discountAmount),
        serviceChargeAmount: Number(booking.serviceChargeAmount),
        totalAmount: Number(booking.totalAmount),
        manualPriceOverrideAmount:
          booking.manualPriceOverrideAmount !== null &&
          booking.manualPriceOverrideAmount !== undefined
            ? Number(booking.manualPriceOverrideAmount)
            : null,
        effectiveTotal,
        totalFormatted,
        exchangeRateUsed: Number(booking.exchangeRateUsed),
        mealPlan: booking.mealPlan
          ? {
              id: booking.mealPlan.id,
              code: booking.mealPlan.code,
              name: booking.mealPlan.name,
            }
          : null,
        promoCode: booking.promoCode
          ? {
              code: booking.promoCode.code,
              description: booking.promoCode.description,
            }
          : null,
        priceBreakdownJson: booking.priceBreakdownJson,
      },
      property: {
        propertyName: setting.propertyName,
        checkInTime: setting.checkInTime,
        checkOutTime: setting.checkOutTime,
        whatsappNumber: setting.whatsappNumber,
        email: setting.email,
        address: setting.address,
        timezone: setting.timezone,
      },
      guestWhatsappLink,
    };
  }

  // ============================================================================
  // Admin Bookings Management
  // ============================================================================

  async listAdminBookings(query: unknown) {
    const parsed = parseOrThrow(AdminBookingListQuerySchema, query ?? {});
    const { status, source, from, to, hasSyncConflict, q, page, limit } =
      parsed;

    const where: Prisma.BookingWhereInput = {
      ...(status ? { status } : {}),
      ...(source ? { source } : {}),
      ...(hasSyncConflict !== undefined ? { hasSyncConflict } : {}),
      ...(from ? { checkOutDate: { gt: toUtcCalendarDate(from) } } : {}),
      ...(to ? { checkInDate: { lte: toUtcCalendarDate(to) } } : {}),
      ...(q && q.length > 0
        ? {
            OR: [
              { bookingRef: { contains: q, mode: 'insensitive' } },
              { externalRef: { contains: q, mode: 'insensitive' } },
              {
                guest: {
                  OR: [
                    { fullName: { contains: q, mode: 'insensitive' } },
                    { email: { contains: q, mode: 'insensitive' } },
                    { whatsappNumber: { contains: q, mode: 'insensitive' } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: BOOKING_INCLUDE,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items: items.map((b) => serializeBooking(b)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAdminBookingById(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const waContext = this.toWhatsAppContext(booking);
    const [whatsappConfirmUrl, whatsappDeclineUrl] = await Promise.all([
      this.safeBuildWhatsAppLink(waContext, 'confirm'),
      this.safeBuildWhatsAppLink(waContext, 'decline'),
    ]);

    return {
      booking: serializeBooking(booking),
      whatsappConfirmUrl,
      whatsappDeclineUrl,
    };
  }

  async createManualBooking(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const parsed = parseOrThrow(ManualBookingSchema, input);
    assertOverrideReasonIfAmountSet(
      parsed.manualPriceOverrideAmount,
      parsed.manualPriceOverrideReason,
    );

    const setting = await this.getSiteSettingOrThrow();
    const quote = await this.pricing.calculateQuote(toQuoteRequest(parsed), {
      now,
      skipSameDayCutoff: true,
      includeUnpublished: true,
    });

    const categoryIds = Array.from(
      new Set(quote.rooms.map((r) => r.roomCategoryId)),
    ).sort();
    const holdExpiresAt =
      parsed.status === 'PENDING'
        ? new Date(now.getTime() + setting.pendingHoldHours * 3_600_000)
        : null;

    const createdBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockCategoryUnitsForUpdate(tx, categoryIds, false);

      const preferredQueueByCategory = new Map<string, string[]>();
      if (parsed.preferredUnitIds && parsed.preferredUnitIds.length > 0) {
        const preferredUnits = await tx.roomUnit.findMany({
          where: {
            id: { in: parsed.preferredUnitIds },
            isActive: true,
          },
          select: { id: true, categoryId: true },
        });
        const unitById = new Map(preferredUnits.map((u) => [u.id, u]));
        for (const unitId of parsed.preferredUnitIds) {
          const unit = unitById.get(unitId);
          if (!unit) {
            throw new BadRequestException(
              `Preferred room unit not found or inactive: ${unitId}`,
            );
          }
          if (!categoryIds.includes(unit.categoryId)) {
            throw new BadRequestException(
              `Preferred room unit ${unitId} does not match any requested room category`,
            );
          }
          const list = preferredQueueByCategory.get(unit.categoryId) ?? [];
          list.push(unit.id);
          preferredQueueByCategory.set(unit.categoryId, list);
        }
      }

      const assignedByCategory = new Map<string, string[]>();
      for (const categoryId of categoryIds) {
        const needed = quote.rooms.filter(
          (r) => r.roomCategoryId === categoryId,
        ).length;
        const activeCategoryUnits = await tx.roomUnit.findMany({
          where: { categoryId, isActive: true },
          orderBy: { unitCode: 'asc' },
          select: { id: true },
        });
        const activeIds = activeCategoryUnits.map((u) => u.id);
        const occupiedMap = await this.availability.getOccupiedIntervalsByUnit(
          activeIds,
          quote.checkInDate,
          quote.checkOutDate,
          { tx, now },
        );
        const freeIds = activeIds.filter((uid) => {
          const intervals = occupiedMap.get(uid) ?? [];
          return !intervals.some((iv) =>
            rangesOverlap(iv.start, iv.end, quote.checkInDate, quote.checkOutDate),
          );
        });

        const preferred = preferredQueueByCategory.get(categoryId) ?? [];
        if (preferred.length > needed) {
          throw new BadRequestException(
            `Too many preferred units specified for category ${categoryId}`,
          );
        }
        const freeSet = new Set(freeIds);
        const chosen: string[] = [];
        for (const prefId of preferred) {
          if (!freeSet.has(prefId) || chosen.includes(prefId)) {
            throw new ConflictException(
              `Preferred room unit ${prefId} is not available for selected dates`,
            );
          }
          chosen.push(prefId);
        }
        for (const freeId of freeIds) {
          if (chosen.length >= needed) {
            break;
          }
          if (!chosen.includes(freeId)) {
            chosen.push(freeId);
          }
        }
        if (chosen.length < needed) {
          throw new ConflictException(
            `Not enough available units in category ${categoryId}`,
          );
        }
        assignedByCategory.set(categoryId, chosen);
      }

      const allocationRows = buildAllocationCreateRows(
        quote.rooms,
        assignedByCategory,
      );

      const guest = await this.upsertGuestInTx(tx, {
        fullName: parsed.fullName,
        email: parsed.email,
        countryCode: quote.countryCode,
        whatsappNumber: parsed.whatsappNumber,
      });

      const bookingRef = await this.generateUniqueBookingRef(
        tx,
        setting.timezone,
        now,
      );
      const guestStatusToken = randomBytes(32).toString('hex');

      if (quote.promo) {
        await this.incrementPromoInTx(tx, quote.promo.id);
      }

      return tx.booking.create({
        data: {
          bookingRef,
          guestStatusToken,
          guestId: guest.id,
          source: parsed.source,
          externalRef: parsed.externalRef?.trim() || null,
          status: parsed.status,
          hasSyncConflict: false,
          checkInDate: toUtcCalendarDate(quote.checkInDate),
          checkOutDate: toUtcCalendarDate(quote.checkOutDate),
          nights: quote.nights,
          adults: quote.adults,
          children: quote.children,
          infants: quote.infants,
          countryCode: quote.countryCode,
          pricingTier: quote.pricingTier,
          displayCurrency: quote.displayCurrency,
          mealPlanId: quote.meals.selectedMealPlanId,
          promoCodeId: quote.promo?.id ?? null,
          specialRequests: parsed.specialRequests?.trim() || null,
          arrivalTimeNote: parsed.arrivalTimeNote?.trim() || null,
          adminInternalNotes: parsed.adminInternalNotes?.trim() || null,
          subtotalRooms: quote.subtotalRooms,
          subtotalExtraGuests: quote.subtotalExtraGuests,
          subtotalMeals: quote.subtotalMeals,
          subtotalExtras: quote.subtotalExtras,
          discountAmount: quote.discountAmount,
          serviceChargeAmount: quote.serviceChargeAmount,
          totalAmount: quote.totalAmount,
          exchangeRateUsed: quote.exchangeRateUsed,
          priceBreakdownJson: quote as unknown as Prisma.InputJsonValue,
          manualPriceOverrideAmount:
            parsed.manualPriceOverrideAmount !== undefined
              ? parsed.manualPriceOverrideAmount
              : null,
          manualPriceOverrideReason:
            parsed.manualPriceOverrideReason?.trim() || null,
          holdExpiresAt,
          approvedById: parsed.status === 'CONFIRMED' ? (actorId ?? null) : null,
          approvedAt: parsed.status === 'CONFIRMED' ? now : null,
          allocations: {
            create: allocationRows,
          },
          extras: {
            create: buildExtraCreateRows(quote.extras),
          },
        },
        include: BOOKING_INCLUDE,
      });
    });

    const serialized = serializeBooking(createdBooking);
    await this.auditLog.record({
      userId: actorId,
      action: 'MANUAL_BOOKING_CREATED',
      entityType: 'Booking',
      entityId: createdBooking.id,
      after: {
        bookingRef: serialized.bookingRef,
        status: serialized.status,
        source: serialized.source,
        totalAmount: serialized.totalAmount,
        manualPriceOverrideAmount: serialized.manualPriceOverrideAmount,
        manualPriceOverrideReason: serialized.manualPriceOverrideReason,
      },
      ipAddress,
    });

    return { booking: serialized };
  }

  async approveBooking(
    id: string,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const preflight = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!preflight) {
      throw new NotFoundException('Booking not found');
    }
    if (preflight.status !== 'PENDING' && preflight.status !== 'EXPIRED') {
      throw new ConflictException(
        `Cannot approve booking in status ${preflight.status}`,
      );
    }

    const updatedBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockBookingRowForUpdate(tx, id);

      const current = await tx.booking.findUnique({
        where: { id },
        include: BOOKING_INCLUDE,
      });
      if (!current) {
        throw new NotFoundException('Booking not found');
      }
      if (current.status !== 'PENDING' && current.status !== 'EXPIRED') {
        throw new ConflictException(
          `Cannot approve booking in status ${current.status}`,
        );
      }

      const allocations = current.allocations ?? [];
      const categoryIds = Array.from(
        new Set(allocations.map((a) => a.roomCategoryId)),
      ).sort();
      await this.lockCategoryUnitsForUpdate(tx, categoryIds, true);

      const checkInIso = toIsoDateString(current.checkInDate);
      const checkOutIso = toIsoDateString(current.checkOutDate);

      const byCategory = new Map<string, typeof allocations>();
      for (const alloc of allocations) {
        const list = byCategory.get(alloc.roomCategoryId) ?? [];
        list.push(alloc);
        byCategory.set(alloc.roomCategoryId, list);
      }

      for (const [categoryId, categoryAllocs] of byCategory.entries()) {
        const freeUnits = await this.availability.findContinuouslyFreeUnits(
          categoryId,
          checkInIso,
          checkOutIso,
          { tx, now, excludeBookingId: current.id },
        );
        if (freeUnits.length < categoryAllocs.length) {
          throw new ConflictException(
            'Selected room units are no longer continuously available for these dates',
          );
        }

        const freeIdSet = new Set(freeUnits.map((u) => u.id));
        const usedUnitIds = new Set<string>();
        const needsReassign: typeof categoryAllocs = [];

        for (const alloc of categoryAllocs) {
          if (freeIdSet.has(alloc.roomUnitId) && !usedUnitIds.has(alloc.roomUnitId)) {
            usedUnitIds.add(alloc.roomUnitId);
          } else {
            needsReassign.push(alloc);
          }
        }

        const remainingFree = freeUnits.filter((u) => !usedUnitIds.has(u.id));
        for (let i = 0; i < needsReassign.length; i += 1) {
          const targetUnit = remainingFree[i];
          if (!targetUnit) {
            throw new ConflictException(
              'Selected room units are no longer continuously available for these dates',
            );
          }
          usedUnitIds.add(targetUnit.id);
          await tx.bookingRoomAllocation.update({
            where: { id: needsReassign[i].id },
            data: { roomUnitId: targetUnit.id },
          });
        }
      }

      // Only re-increment promo usage when recovering an EXPIRED hold (HoldExpiryService already decremented it);
      // still-PENDING holds (even overdue before cron runs) still hold their promo increment.
      if (current.status === 'EXPIRED' && current.promoCodeId) {
        await this.incrementPromoInTx(tx, current.promoCodeId);
      }

      return tx.booking.update({
        where: { id },
        data: {
          status: 'CONFIRMED',
          holdExpiresAt: null,
          approvedById: actorId ?? null,
          approvedAt: now,
        },
        include: BOOKING_INCLUDE,
      });
    });

    const serialized = serializeBooking(updatedBooking);
    const waContext = this.toWhatsAppContext(updatedBooking);

    await this.auditLog.record({
      userId: actorId,
      action: 'BOOKING_APPROVED',
      entityType: 'Booking',
      entityId: id,
      before: {
        status: preflight.status,
        holdExpiresAt: preflight.holdExpiresAt,
      },
      after: {
        status: updatedBooking.status,
        holdExpiresAt: updatedBooking.holdExpiresAt,
        approvedAt: updatedBooking.approvedAt,
      },
      ipAddress,
    });

    const [emailResult, whatsappConfirmUrl] = await Promise.all([
      this.safeSendEmail(
        'APPROVED',
        this.toEmailContext(updatedBooking, waContext),
      ),
      this.safeBuildWhatsAppLink(waContext, 'confirm'),
    ]);

    return {
      booking: serialized,
      emailResult,
      whatsappConfirmUrl,
    };
  }

  async declineBooking(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsedBody = parseOrThrow(ReasonOptionalSchema, input);
    const declineReason =
      parsedBody?.declineReason ?? parsedBody?.reason ?? undefined;

    const preflight = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!preflight) {
      throw new NotFoundException('Booking not found');
    }
    if (preflight.status !== 'PENDING') {
      throw new ConflictException(
        `Only PENDING bookings can be declined (current status: ${preflight.status})`,
      );
    }

    const updatedBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockBookingRowForUpdate(tx, id);

      const current = await tx.booking.findUnique({
        where: { id },
        include: BOOKING_INCLUDE,
      });
      if (!current) {
        throw new NotFoundException('Booking not found');
      }
      if (current.status !== 'PENDING') {
        throw new ConflictException(
          `Only PENDING bookings can be declined (current status: ${current.status})`,
        );
      }

      await this.decrementPromoInTx(tx, current.promoCodeId);

      return tx.booking.update({
        where: { id },
        data: {
          status: 'DECLINED',
          holdExpiresAt: null,
          ...(declineReason ? { cancellationReason: declineReason } : {}),
        },
        include: BOOKING_INCLUDE,
      });
    });

    const serialized = serializeBooking(updatedBooking);
    const waContext = this.toWhatsAppContext(updatedBooking);

    await this.auditLog.record({
      userId: actorId,
      action: 'BOOKING_DECLINED',
      entityType: 'Booking',
      entityId: id,
      before: { status: preflight.status },
      after: { status: updatedBooking.status, declineReason: declineReason ?? null },
      ipAddress,
    });

    const [emailResult, whatsappDeclineUrl] = await Promise.all([
      this.safeSendEmail(
        'DECLINED',
        this.toEmailContext(updatedBooking, waContext, { declineReason }),
      ),
      this.safeBuildWhatsAppLink(waContext, 'decline'),
    ]);

    return {
      booking: serialized,
      emailResult,
      whatsappDeclineUrl,
    };
  }

  async cancelBooking(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const parsedBody = parseOrThrow(ReasonOptionalSchema, input);
    const cancellationReason =
      parsedBody?.cancellationReason ?? parsedBody?.reason ?? null;

    const preflight = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!preflight) {
      throw new NotFoundException('Booking not found');
    }
    if (preflight.status !== 'PENDING' && preflight.status !== 'CONFIRMED') {
      throw new ConflictException(
        `Cannot cancel booking in status ${preflight.status}`,
      );
    }

    const updatedBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockBookingRowForUpdate(tx, id);

      const current = await tx.booking.findUnique({
        where: { id },
        include: BOOKING_INCLUDE,
      });
      if (!current) {
        throw new NotFoundException('Booking not found');
      }
      if (current.status !== 'PENDING' && current.status !== 'CONFIRMED') {
        throw new ConflictException(
          `Cannot cancel booking in status ${current.status}`,
        );
      }

      await this.decrementPromoInTx(tx, current.promoCodeId);

      return tx.booking.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          holdExpiresAt: null,
          cancelledAt: now,
          cancellationReason,
        },
        include: BOOKING_INCLUDE,
      });
    });

    const serialized = serializeBooking(updatedBooking);
    await this.auditLog.record({
      userId: actorId,
      action: 'BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: id,
      before: { status: preflight.status },
      after: {
        status: updatedBooking.status,
        cancelledAt: updatedBooking.cancelledAt,
        cancellationReason,
      },
      ipAddress,
    });

    return { booking: serialized };
  }

  async updateAdminBooking(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const parsed = parseOrThrow(UpdateAdminBookingSchema, input);

    if (
      parsed.manualPriceOverrideAmount !== undefined &&
      parsed.manualPriceOverrideAmount !== null
    ) {
      assertOverrideReasonIfAmountSet(
        parsed.manualPriceOverrideAmount,
        parsed.manualPriceOverrideReason,
      );
    }

    const preflight = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!preflight) {
      throw new NotFoundException('Booking not found');
    }

    const updatedBooking = await this.prisma.$transaction(async (tx) => {
      await this.lockBookingRowForUpdate(tx, id);

      const current = await tx.booking.findUnique({
        where: { id },
        include: BOOKING_INCLUDE,
      });
      if (!current) {
        throw new NotFoundException('Booking not found');
      }

      const datesChanged =
        parsed.checkInDate !== undefined || parsed.checkOutDate !== undefined;
      const guestsChanged =
        parsed.adults !== undefined ||
        parsed.children !== undefined ||
        parsed.infants !== undefined;
      const unitsChanged = parsed.roomUnitAssignments !== undefined;

      const EDITABLE_STAY_STATUSES: BookingStatus[] = [
        'PENDING',
        'CONFIRMED',
        'CHECKED_IN',
      ];
      if (
        (datesChanged || guestsChanged || unitsChanged) &&
        !EDITABLE_STAY_STATUSES.includes(current.status)
      ) {
        throw new BadRequestException(
          `Cannot modify stay dates, guests, or room units for booking in status ${current.status}`,
        );
      }

      if (parsed.status) {
        const allowedFrom: Record<'CHECKED_IN' | 'CHECKED_OUT', BookingStatus[]> = {
          CHECKED_IN: ['CONFIRMED'],
          CHECKED_OUT: ['CONFIRMED', 'CHECKED_IN'],
        };
        if (!allowedFrom[parsed.status].includes(current.status)) {
          throw new ConflictException(
            `Cannot transition booking from ${current.status} to ${parsed.status}`,
          );
        }
      }

      const nextCheckIn =
        parsed.checkInDate ?? toIsoDateString(current.checkInDate);
      const nextCheckOut =
        parsed.checkOutDate ?? toIsoDateString(current.checkOutDate);
      if (nextCheckOut <= nextCheckIn) {
        throw new BadRequestException('checkOutDate must be after checkInDate');
      }
      const nextNights = diffNights(nextCheckIn, nextCheckOut);
      const nextAdults = parsed.adults ?? current.adults;
      const nextChildren = parsed.children ?? current.children;
      const nextInfants = parsed.infants ?? current.infants;

      const currentAllocs = current.allocations ?? [];
      const unitReplacements = new Map<string, string>();
      let targetUnitById = new Map<string, { id: string; categoryId: string }>();

      if (datesChanged || unitsChanged) {
        if (parsed.roomUnitAssignments) {
          const allTargetUnitIds = parsed.roomUnitAssignments.map(
            (a) => a.roomUnitId,
          );
          if (new Set(allTargetUnitIds).size !== allTargetUnitIds.length) {
            throw new BadRequestException(
              'Duplicate roomUnitId in roomUnitAssignments',
            );
          }

          if (parsed.roomUnitAssignments.every((a) => a.allocationId)) {
            for (const assignment of parsed.roomUnitAssignments) {
              if (
                !currentAllocs.some((a) => a.id === assignment.allocationId)
              ) {
                throw new BadRequestException(
                  `Allocation not found on booking: ${assignment.allocationId}`,
                );
              }
              unitReplacements.set(
                assignment.allocationId!,
                assignment.roomUnitId,
              );
            }
          } else {
            if (parsed.roomUnitAssignments.length !== currentAllocs.length) {
              throw new BadRequestException(
                'roomUnitAssignments count must match existing booking allocations',
              );
            }
            for (let i = 0; i < currentAllocs.length; i += 1) {
              unitReplacements.set(
                currentAllocs[i].id,
                parsed.roomUnitAssignments[i].roomUnitId,
              );
            }
          }
        }

        const targetUnitIds = currentAllocs.map(
          (alloc) => unitReplacements.get(alloc.id) ?? alloc.roomUnitId,
        );
        if (new Set(targetUnitIds).size !== targetUnitIds.length) {
          throw new BadRequestException(
            'Cannot assign the same room unit twice within one booking',
          );
        }

        const targetUnits = await tx.roomUnit.findMany({
          where: { id: { in: targetUnitIds }, isActive: true },
          select: { id: true, categoryId: true },
        });
        targetUnitById = new Map(targetUnits.map((u) => [u.id, u]));
        for (const uid of targetUnitIds) {
          if (!targetUnitById.has(uid)) {
            throw new BadRequestException(
              `Room unit not found or inactive: ${uid}`,
            );
          }
        }

        const categoryIdsToLock = Array.from(
          new Set([
            ...currentAllocs.map((a) => a.roomCategoryId),
            ...targetUnits.map((u) => u.categoryId),
          ]),
        );
        await this.lockCategoryUnitsForUpdate(tx, categoryIdsToLock, false);

        const occupiedMap = await this.availability.getOccupiedIntervalsByUnit(
          targetUnitIds,
          nextCheckIn,
          nextCheckOut,
          { tx, now, excludeBookingId: id },
        );

        for (const uid of targetUnitIds) {
          const intervals = occupiedMap.get(uid) ?? [];
          if (
            intervals.some((iv) =>
              rangesOverlap(iv.start, iv.end, nextCheckIn, nextCheckOut),
            )
          ) {
            throw new ConflictException(
              `Room unit ${uid} is occupied during ${nextCheckIn} to ${nextCheckOut}`,
            );
          }
        }
      }

      const finalAllocations = currentAllocs.map((alloc) => {
        const targetUnitId = unitReplacements.get(alloc.id) ?? alloc.roomUnitId;
        const targetCategoryId =
          targetUnitById.get(targetUnitId)?.categoryId ?? alloc.roomCategoryId;
        return {
          alloc,
          targetUnitId,
          targetCategoryId,
        };
      });

      const categoriesChanged = finalAllocations.some(
        (item) => item.targetCategoryId !== item.alloc.roomCategoryId,
      );

      let recomputedQuote: BookingQuote | null = null;
      if (
        (datesChanged || guestsChanged || categoriesChanged) &&
        finalAllocations.length > 0
      ) {
        const roomsByCategory = new Map<string, number>();
        for (const item of finalAllocations) {
          roomsByCategory.set(
            item.targetCategoryId,
            (roomsByCategory.get(item.targetCategoryId) ?? 0) + 1,
          );
        }

        const sumAllocAdults = finalAllocations.reduce(
          (sum, item) => sum + item.alloc.assignedAdults,
          0,
        );
        const sumAllocChildren = finalAllocations.reduce(
          (sum, item) => sum + item.alloc.assignedChildren,
          0,
        );
        const sumAllocInfants = finalAllocations.reduce(
          (sum, item) => sum + item.alloc.assignedInfants,
          0,
        );
        const canPreserveExplicitAllocGuests =
          !guestsChanged &&
          !categoriesChanged &&
          sumAllocAdults === nextAdults &&
          sumAllocChildren === nextChildren &&
          sumAllocInfants === nextInfants;

        recomputedQuote = await this.pricing.calculateQuote(
          {
            checkInDate: nextCheckIn,
            checkOutDate: nextCheckOut,
            countryCode: current.countryCode,
            adults: nextAdults,
            children: nextChildren,
            infants: nextInfants,
            rooms: Array.from(roomsByCategory.entries()).map(
              ([roomCategoryId, quantity]) => ({
                roomCategoryId,
                quantity,
              }),
            ),
            ...(canPreserveExplicitAllocGuests
              ? {
                  roomAllocations: finalAllocations.map((item) => ({
                    roomCategoryId: item.targetCategoryId,
                    assignedAdults: item.alloc.assignedAdults,
                    assignedChildren: item.alloc.assignedChildren,
                    assignedInfants: item.alloc.assignedInfants,
                  })),
                }
              : {}),
            ...(current.mealPlanId ? { mealPlanId: current.mealPlanId } : {}),
            ...(current.promoCode?.code
              ? { promoCode: current.promoCode.code }
              : {}),
            extras: (current.extras ?? []).map((ex) => ({
              extraServiceId: ex.extraServiceId,
              quantity: ex.quantity,
              isReturnTrip: ex.isReturnTrip,
              ...(ex.scheduledDate
                ? { scheduledDate: toIsoDateString(ex.scheduledDate) }
                : {}),
              ...(ex.notes ? { notes: ex.notes } : {}),
            })),
          },
          {
            now,
            skipSameDayCutoff: true,
            includeUnpublished: true,
            skipPromoLimits: true,
          },
        );
      }

      if (recomputedQuote) {
        const quotedByCategory = new Map<string, QuotedRoomLine[]>();
        for (const quotedRoom of recomputedQuote.rooms) {
          const list = quotedByCategory.get(quotedRoom.roomCategoryId) ?? [];
          list.push(quotedRoom);
          quotedByCategory.set(quotedRoom.roomCategoryId, list);
        }

        for (const item of finalAllocations) {
          const quotedRoom = quotedByCategory.get(item.targetCategoryId)?.shift();
          await tx.bookingRoomAllocation.update({
            where: { id: item.alloc.id },
            data: {
              ...(item.targetUnitId !== item.alloc.roomUnitId
                ? { roomUnitId: item.targetUnitId }
                : {}),
              ...(item.targetCategoryId !== item.alloc.roomCategoryId
                ? { roomCategoryId: item.targetCategoryId }
                : {}),
              ...(quotedRoom
                ? {
                    assignedAdults: quotedRoom.assignedAdults,
                    assignedChildren: quotedRoom.assignedChildren,
                    assignedInfants: quotedRoom.assignedInfants,
                    nightlyBreakdownJson:
                      quotedRoom.nightlyBreakdown as unknown as Prisma.InputJsonValue,
                    lineTotal: quotedRoom.lineTotal,
                  }
                : {}),
            },
          });
        }

        const currentExtras = current.extras ?? [];
        if (
          currentExtras.length > 0 &&
          currentExtras.length === recomputedQuote.extras.length &&
          typeof tx.bookingExtra?.update === 'function'
        ) {
          for (let i = 0; i < currentExtras.length; i += 1) {
            const quotedExtra = recomputedQuote.extras[i];
            await tx.bookingExtra.update({
              where: { id: currentExtras[i].id },
              data: {
                unitPriceSnapshot: quotedExtra.unitPrice,
                lineTotal: quotedExtra.lineTotal,
              },
            });
          }
        }
      } else if (unitsChanged) {
        for (const item of finalAllocations) {
          if (item.targetUnitId !== item.alloc.roomUnitId) {
            await tx.bookingRoomAllocation.update({
              where: { id: item.alloc.id },
              data: {
                roomUnitId: item.targetUnitId,
                roomCategoryId: item.targetCategoryId,
              },
            });
          }
        }
      }

      const updateData: Prisma.BookingUncheckedUpdateInput = {};
      if (datesChanged) {
        updateData.checkInDate = toUtcCalendarDate(nextCheckIn);
        updateData.checkOutDate = toUtcCalendarDate(nextCheckOut);
        updateData.nights = nextNights;
      }
      if (parsed.adults !== undefined) updateData.adults = parsed.adults;
      if (parsed.children !== undefined) updateData.children = parsed.children;
      if (parsed.infants !== undefined) updateData.infants = parsed.infants;
      if (recomputedQuote) {
        updateData.subtotalRooms = recomputedQuote.subtotalRooms;
        updateData.subtotalExtraGuests = recomputedQuote.subtotalExtraGuests;
        updateData.subtotalMeals = recomputedQuote.subtotalMeals;
        updateData.subtotalExtras = recomputedQuote.subtotalExtras;
        updateData.discountAmount = recomputedQuote.discountAmount;
        updateData.serviceChargeAmount = recomputedQuote.serviceChargeAmount;
        updateData.totalAmount = recomputedQuote.totalAmount;
        updateData.exchangeRateUsed = recomputedQuote.exchangeRateUsed;
        updateData.priceBreakdownJson =
          recomputedQuote as unknown as Prisma.InputJsonValue;
      }
      if (parsed.status !== undefined) updateData.status = parsed.status;
      if (parsed.hasSyncConflict !== undefined) {
        updateData.hasSyncConflict = parsed.hasSyncConflict;
      }
      if (parsed.adminInternalNotes !== undefined) {
        updateData.adminInternalNotes = parsed.adminInternalNotes;
      }
      if (parsed.specialRequests !== undefined) {
        updateData.specialRequests = parsed.specialRequests;
      }
      if (parsed.arrivalTimeNote !== undefined) {
        updateData.arrivalTimeNote = parsed.arrivalTimeNote;
      }
      if (parsed.manualPriceOverrideAmount !== undefined) {
        updateData.manualPriceOverrideAmount = parsed.manualPriceOverrideAmount;
        updateData.manualPriceOverrideReason =
          parsed.manualPriceOverrideAmount === null
            ? null
            : parsed.manualPriceOverrideReason?.trim() ?? null;
      } else if (parsed.manualPriceOverrideReason !== undefined) {
        updateData.manualPriceOverrideReason = parsed.manualPriceOverrideReason;
      }

      return tx.booking.update({
        where: { id },
        data: updateData,
        include: BOOKING_INCLUDE,
      });
    });

    const serializedBefore = serializeBooking(preflight);
    const serializedAfter = serializeBooking(updatedBooking);

    await this.auditLog.record({
      userId: actorId,
      action: 'BOOKING_UPDATED',
      entityType: 'Booking',
      entityId: id,
      before: {
        status: serializedBefore.status,
        checkInDate: serializedBefore.checkInDate,
        checkOutDate: serializedBefore.checkOutDate,
        adults: serializedBefore.adults,
        children: serializedBefore.children,
        infants: serializedBefore.infants,
        totalAmount: serializedBefore.totalAmount,
        allocations: serializedBefore.allocations.map((a) => ({
          id: a.id,
          roomUnitId: a.roomUnitId,
        })),
        manualPriceOverrideAmount: serializedBefore.manualPriceOverrideAmount,
        manualPriceOverrideReason: serializedBefore.manualPriceOverrideReason,
        adminInternalNotes: serializedBefore.adminInternalNotes,
      },
      after: {
        status: serializedAfter.status,
        checkInDate: serializedAfter.checkInDate,
        checkOutDate: serializedAfter.checkOutDate,
        adults: serializedAfter.adults,
        children: serializedAfter.children,
        infants: serializedAfter.infants,
        totalAmount: serializedAfter.totalAmount,
        allocations: serializedAfter.allocations.map((a) => ({
          id: a.id,
          roomUnitId: a.roomUnitId,
        })),
        manualPriceOverrideAmount: serializedAfter.manualPriceOverrideAmount,
        manualPriceOverrideReason: serializedAfter.manualPriceOverrideReason,
        adminInternalNotes: serializedAfter.adminInternalNotes,
      },
      ipAddress,
    });

    return { booking: serializedAfter };
  }

  // ============================================================================
  // Admin Room Blocks & OTA Block Promotion
  // ============================================================================

  async listAdminBlocks(query: unknown) {
    const parsed = parseOrThrow(AdminBlockListQuerySchema, query ?? {});
    const where: Prisma.RoomBlockWhereInput = {
      ...(parsed.roomUnitId ? { roomUnitId: parsed.roomUnitId } : {}),
      ...(parsed.source ? { source: parsed.source as RoomBlockSource } : {}),
      ...(parsed.from
        ? { endDate: { gt: toUtcCalendarDate(parsed.from) } }
        : {}),
      ...(parsed.to
        ? { startDate: { lt: toUtcCalendarDate(parsed.to) } }
        : {}),
    };

    const items = await this.prisma.roomBlock.findMany({
      where,
      orderBy: [{ startDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        roomUnit: {
          include: {
            category: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
        icalFeed: {
          select: { id: true, channelName: true, label: true },
        },
        promotedBooking: {
          select: { id: true, bookingRef: true, status: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return {
      items: items.map((item) => ({
        ...item,
        startDate: toIsoDateString(item.startDate),
        endDate: toIsoDateString(item.endDate),
      })),
    };
  }

  async createManualBlock(
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(CreateManualBlockSchema, input);
    if (!isValidIsoDate(parsed.startDate) || !isValidIsoDate(parsed.endDate)) {
      throw new BadRequestException('Invalid date format');
    }

    const unit = await this.prisma.roomUnit.findUnique({
      where: { id: parsed.roomUnitId },
      select: { id: true, unitCode: true, displayName: true },
    });
    if (!unit) {
      throw new NotFoundException('Room unit not found');
    }

    const created = await this.prisma.roomBlock.create({
      data: {
        roomUnitId: parsed.roomUnitId,
        source: 'MANUAL_ADMIN',
        channelName: parsed.channelName,
        summary: parsed.summary,
        startDate: toUtcCalendarDate(parsed.startDate),
        endDate: toUtcCalendarDate(parsed.endDate),
        createdById: actorId ?? null,
      },
      include: {
        roomUnit: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    const serialized = {
      ...created,
      startDate: toIsoDateString(created.startDate),
      endDate: toIsoDateString(created.endDate),
    };

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_BLOCK_CREATED',
      entityType: 'RoomBlock',
      entityId: created.id,
      after: serialized,
      ipAddress,
    });

    return { block: serialized };
  }

  async deleteManualBlock(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.roomBlock.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Room block not found');
    }
    if (existing.source !== 'MANUAL_ADMIN') {
      throw new BadRequestException(
        'Imported iCal room blocks cannot be deleted directly',
      );
    }

    await this.prisma.roomBlock.delete({ where: { id } });

    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_BLOCK_DELETED',
      entityType: 'RoomBlock',
      entityId: id,
      before: {
        ...existing,
        startDate: toIsoDateString(existing.startDate),
        endDate: toIsoDateString(existing.endDate),
      },
      ipAddress,
    });
  }

  async promoteBlockToBooking(
    blockId: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
    options?: { now?: Date },
  ) {
    const now = options?.now ?? new Date();
    const parsed = parseOrThrow(PromoteBlockSchema, input);
    const setting = await this.getSiteSettingOrThrow();

    let createdBooking: BookingWithRelations;
    try {
      createdBooking = await this.prisma.$transaction(async (tx) => {
        const block = await tx.roomBlock.findUnique({
          where: { id: blockId },
          include: {
            roomUnit: {
              include: {
                category: true,
              },
            },
            promotedBooking: {
              select: { id: true, bookingRef: true },
            },
          },
        });

        if (!block) {
          throw new NotFoundException('Room block not found');
        }
        if (block.promotedBooking) {
          throw new ConflictException(
            `Room block has already been promoted to booking ${block.promotedBooking.bookingRef}`,
          );
        }
        if (block.source !== 'ICAL_IMPORT') {
          throw new BadRequestException(
            'Only imported iCal room blocks can be promoted to a booking',
          );
        }

        const startIso = toIsoDateString(block.startDate);
        const endIso = toIsoDateString(block.endDate);
        const nights = diffNights(startIso, endIso);
        if (nights <= 0) {
          throw new BadRequestException(
            'Room block dates do not form a valid stay',
          );
        }

        const pricingTier =
          setting.enableResidentTier && parsed.countryCode === 'LK'
            ? 'RESIDENT'
            : 'INTERNATIONAL';
        const displayCurrency: DisplayCurrency =
          pricingTier === 'RESIDENT' ? 'LKR' : 'USD';
        const exchangeRateUsed = Number(setting.usdToLkrRate);

        const nightlyBase = Number(
          pricingTier === 'RESIDENT'
            ? block.roomUnit.category.localBaseRateLkr
            : block.roomUnit.category.intlBaseRateUsd,
        );
        const computedRoomSubtotal = Math.round(nightlyBase * nights * 100) / 100;
        const hasManualOverride =
          parsed.manualPriceOverrideAmount !== undefined &&
          parsed.manualPriceOverrideAmount !== null;

        const guest = await this.upsertGuestInTx(tx, {
          fullName: parsed.fullName,
          email: parsed.email,
          countryCode: parsed.countryCode,
          whatsappNumber: parsed.whatsappNumber,
        });

        const bookingRef = await this.generateUniqueBookingRef(
          tx,
          setting.timezone,
          now,
        );
        const guestStatusToken = randomBytes(32).toString('hex');
        const source = mapChannelNameToBookingSource(block.channelName);

        return tx.booking.create({
          data: {
            bookingRef,
            guestStatusToken,
            guestId: guest.id,
            source,
            externalRef: parsed.externalRef?.trim() || block.externalUid || null,
            linkedRoomBlockId: block.id,
            status: 'CONFIRMED',
            hasSyncConflict: false,
            checkInDate: block.startDate,
            checkOutDate: block.endDate,
            nights,
            adults: parsed.adults,
            children: parsed.children,
            infants: parsed.infants,
            countryCode: parsed.countryCode,
            pricingTier,
            displayCurrency,
            specialRequests: parsed.specialRequests?.trim() || null,
            adminInternalNotes: parsed.adminInternalNotes?.trim() || null,
            subtotalRooms: computedRoomSubtotal,
            subtotalExtraGuests: 0,
            subtotalMeals: 0,
            subtotalExtras: 0,
            discountAmount: 0,
            serviceChargeAmount: 0,
            totalAmount: computedRoomSubtotal,
            exchangeRateUsed,
            priceBreakdownJson: {
              promotedFromRoomBlockId: block.id,
              channelName: block.channelName,
              summary: block.summary,
              nights,
              computedRoomSubtotal,
            } as Prisma.InputJsonValue,
            manualPriceOverrideAmount: hasManualOverride
              ? parsed.manualPriceOverrideAmount
              : null,
            manualPriceOverrideReason: hasManualOverride
              ? parsed.manualPriceOverrideReason?.trim() ||
                'Promoted from OTA iCal block'
              : null,
            holdExpiresAt: null,
            approvedById: actorId ?? null,
            approvedAt: now,
            allocations: {
              create: [
                {
                  roomCategoryId: block.roomUnit.categoryId,
                  roomUnitId: block.roomUnitId,
                  assignedAdults: parsed.adults,
                  assignedChildren: parsed.children,
                  assignedInfants: parsed.infants,
                  nightlyBreakdownJson: [],
                  lineTotal: hasManualOverride
                    ? Number(parsed.manualPriceOverrideAmount)
                    : computedRoomSubtotal,
                },
              ],
            },
          },
          include: BOOKING_INCLUDE,
        });
      });
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'Room block has already been promoted to a booking',
        );
      }
      throw error;
    }

    const serialized = serializeBooking(createdBooking);
    await this.auditLog.record({
      userId: actorId,
      action: 'ROOM_BLOCK_PROMOTED',
      entityType: 'Booking',
      entityId: createdBooking.id,
      after: {
        bookingRef: serialized.bookingRef,
        linkedRoomBlockId: serialized.linkedRoomBlockId,
        source: serialized.source,
        status: serialized.status,
      },
      ipAddress,
    });

    return { booking: serialized };
  }

  // ============================================================================
  // Admin Guests Directory
  // ============================================================================

  async listAdminGuests(query: unknown) {
    const parsed = parseOrThrow(GuestListQuerySchema, query ?? {});
    const { q, page, limit } = parsed;

    const where: Prisma.GuestWhereInput =
      q && q.length > 0
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { whatsappNumber: { contains: q, mode: 'insensitive' } },
              { countryCode: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {};

    const [items, total] = await Promise.all([
      this.prisma.guest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: { bookings: true },
          },
        },
      }),
      this.prisma.guest.count({ where }),
    ]);

    return {
      items: items.map((guest) => ({
        ...guest,
        bookingCount: guest._count?.bookings ?? 0,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAdminGuestById(id: string) {
    const guest = await this.prisma.guest.findUnique({
      where: { id },
      include: {
        bookings: {
          orderBy: { createdAt: 'desc' },
          include: BOOKING_INCLUDE,
        },
      },
    });

    if (!guest) {
      throw new NotFoundException('Guest not found');
    }

    return {
      guest: {
        ...guest,
        bookings: (guest.bookings ?? []).map((b) => serializeBooking(b)),
      },
    };
  }
}
