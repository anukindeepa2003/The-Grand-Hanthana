import {
  diffNights,
  eachNight,
  getTodayInTimezone,
  isSameDayBookable,
  type QuoteRequest,
  QuoteRequestSchema,
} from '@hanthana/shared';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DisplayCurrency,
  ExtraCategory,
  ExtraPricingMode,
  MealPlanCode,
  Prisma,
  PricingTier,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  parseOrThrow,
  toIsoDateString,
  toUtcCalendarDate,
} from '../rooms/rooms.service';
import type {
  BookingQuote,
  QuotedExtraLine,
  QuotedMealsBreakdown,
  QuotedPromoSummary,
  QuotedRoomLine,
  QuotedRoomMealBreakdown,
  RoomNightBreakdown,
} from './pricing.types';

const INVALID_PROMO_MESSAGE =
  'This promo code is not recognized or is no longer active.';

export function round2(value: number): number {
  return Math.round(Number((value * 100).toFixed(8))) / 100;
}

interface MealPlanRecord {
  id: string;
  code: MealPlanCode;
  name: string;
  applicableTier: string;
  pricePerAdultPerNightUsd: Prisma.Decimal | number | string;
  pricePerAdultPerNightLkr: Prisma.Decimal | number | string;
  childDiscountPct?: Prisma.Decimal | number | string | null;
  isActive?: boolean;
}

interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  isPublished?: boolean;
  intlBaseRateUsd: Prisma.Decimal | number | string;
  intlBaseGuests: number;
  intlMaxGuests: number;
  intlExtraGuestRateUsd: Prisma.Decimal | number | string;
  intlDefaultMealPlan?: MealPlanRecord | null;
  localBaseRateLkr: Prisma.Decimal | number | string;
  localBaseGuests: number;
  localMaxGuests: number;
  localExtraGuestRateLkr: Prisma.Decimal | number | string;
  localDefaultMealPlan?: MealPlanRecord | null;
}

interface RateOverrideCandidate {
  id: string;
  categoryId: string;
  name: string;
  tier: PricingTier;
  nightlyRate: Prisma.Decimal | number | string;
  extraGuestRate: Prisma.Decimal | number | string | null;
  minNights: number | null;
  priority: number;
  isActive: boolean;
  startIso: string;
  endIso: string;
  createdTime: number;
}

interface ExtraServiceRecord {
  id: string;
  slug: string;
  name: string;
  category: ExtraCategory;
  pricingMode: ExtraPricingMode;
  priceUsd: Prisma.Decimal | number | string;
  priceLkr: Prisma.Decimal | number | string;
  applyServiceCharge: boolean;
  requiresNotes: boolean;
  supportsReturnOption: boolean;
  isActive: boolean;
}

interface RoomSlot {
  roomCategoryId: string;
  categorySlug: string;
  categoryName: string;
  baseRate: number;
  baseGuests: number;
  maxGuests: number;
  extraGuestRate: number;
  defaultMealPlan: MealPlanRecord | null;
  assignedAdults: number;
  assignedChildren: number;
  assignedInfants: number;
}

function getMealPlanTierPrice(
  plan: MealPlanRecord | null | undefined,
  tier: PricingTier,
): number {
  if (!plan) {
    return 0;
  }
  return Number(
    tier === 'RESIDENT'
      ? plan.pricePerAdultPerNightLkr
      : plan.pricePerAdultPerNightUsd,
  );
}

function pickExtraCapacitySlot(
  slots: RoomSlot[],
  preferLowestExtraRate: boolean,
): RoomSlot {
  let best: RoomSlot | null = null;
  for (const candidate of slots) {
    if (
      candidate.assignedAdults + candidate.assignedChildren >=
      candidate.maxGuests
    ) {
      continue;
    }
    if (!best) {
      best = candidate;
      continue;
    }
    if (
      preferLowestExtraRate &&
      candidate.extraGuestRate !== best.extraGuestRate
    ) {
      if (candidate.extraGuestRate < best.extraGuestRate) {
        best = candidate;
      }
      continue;
    }
    const candidateExtra =
      candidate.assignedAdults +
      candidate.assignedChildren -
      candidate.baseGuests;
    const bestExtra =
      best.assignedAdults + best.assignedChildren - best.baseGuests;
    if (candidateExtra < bestExtra) {
      best = candidate;
    }
  }
  if (!best) {
    throw new BadRequestException('Selected rooms exceed guest capacity');
  }
  return best;
}

@Injectable()
export class PricingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  private buildRoomSlots(
    parsed: QuoteRequest,
    categoryById: Map<string, CategoryRecord>,
    pricingTier: PricingTier,
    includeUnpublished = false,
  ): RoomSlot[] {
    const createSlot = (cat: CategoryRecord): RoomSlot => ({
      roomCategoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      baseRate: Number(
        pricingTier === 'RESIDENT' ? cat.localBaseRateLkr : cat.intlBaseRateUsd,
      ),
      baseGuests:
        pricingTier === 'RESIDENT' ? cat.localBaseGuests : cat.intlBaseGuests,
      maxGuests:
        pricingTier === 'RESIDENT' ? cat.localMaxGuests : cat.intlMaxGuests,
      extraGuestRate: Number(
        pricingTier === 'RESIDENT'
          ? cat.localExtraGuestRateLkr
          : cat.intlExtraGuestRateUsd,
      ),
      defaultMealPlan:
        pricingTier === 'RESIDENT'
          ? (cat.localDefaultMealPlan ?? null)
          : (cat.intlDefaultMealPlan ?? null),
      assignedAdults: 0,
      assignedChildren: 0,
      assignedInfants: 0,
    });

    const requestedCounts = new Map<string, number>();
    for (const sel of parsed.rooms) {
      const cat = categoryById.get(sel.roomCategoryId);
      if (!cat || (!includeUnpublished && cat.isPublished === false)) {
        throw new BadRequestException(
          `Room category not found or unavailable: ${sel.roomCategoryId}`,
        );
      }
      requestedCounts.set(
        sel.roomCategoryId,
        (requestedCounts.get(sel.roomCategoryId) ?? 0) + sel.quantity,
      );
    }

    if (parsed.roomAllocations && parsed.roomAllocations.length > 0) {
      return this.applyExplicitRoomAllocations(
        parsed,
        categoryById,
        requestedCounts,
        createSlot,
        includeUnpublished,
      );
    }

    const slots: RoomSlot[] = [];
    for (const sel of parsed.rooms) {
      const cat = categoryById.get(sel.roomCategoryId)!;
      for (let i = 0; i < sel.quantity; i += 1) {
        slots.push(createSlot(cat));
      }
    }

    const totalPayingGuests = parsed.adults + parsed.children;
    const totalCapacity = slots.reduce((sum, slot) => sum + slot.maxGuests, 0);
    if (totalPayingGuests > totalCapacity) {
      throw new BadRequestException(
        `Selected rooms accommodate at most ${totalCapacity} guests (excluding infants), but ${totalPayingGuests} guests were requested`,
      );
    }

    let remainingAdults = parsed.adults;
    let remainingChildren = parsed.children;

    if (totalPayingGuests >= slots.length) {
      for (const slot of slots) {
        if (remainingAdults > 0 && slot.baseGuests >= 1) {
          slot.assignedAdults += 1;
          remainingAdults -= 1;
        }
      }
      for (const slot of slots) {
        if (
          slot.assignedAdults + slot.assignedChildren === 0 &&
          remainingChildren > 0 &&
          slot.baseGuests >= 1
        ) {
          slot.assignedChildren += 1;
          remainingChildren -= 1;
        }
      }
    }

    // Fill each room's baseGuests completely (adults first, then children) before overflow slots.
    for (const slot of slots) {
      const availableBase = Math.max(
        0,
        slot.baseGuests - (slot.assignedAdults + slot.assignedChildren),
      );
      const takeAdults = Math.min(remainingAdults, availableBase);
      slot.assignedAdults += takeAdults;
      remainingAdults -= takeAdults;
    }

    for (const slot of slots) {
      const availableBase = Math.max(
        0,
        slot.baseGuests - (slot.assignedAdults + slot.assignedChildren),
      );
      const takeChildren = Math.min(remainingChildren, availableBase);
      slot.assignedChildren += takeChildren;
      remainingChildren -= takeChildren;
    }

    while (remainingAdults > 0) {
      pickExtraCapacitySlot(slots, true).assignedAdults += 1;
      remainingAdults -= 1;
    }

    while (remainingChildren > 0) {
      pickExtraCapacitySlot(slots, false).assignedChildren += 1;
      remainingChildren -= 1;
    }

    if (parsed.infants > 0) {
      const adultRooms = slots.filter((slot) => slot.assignedAdults > 0);
      const targets = adultRooms.length > 0 ? adultRooms : slots;
      for (let i = 0; i < parsed.infants; i += 1) {
        targets[i % targets.length].assignedInfants += 1;
      }
    }

    return slots;
  }

  private applyExplicitRoomAllocations(
    parsed: QuoteRequest,
    categoryById: Map<string, CategoryRecord>,
    requestedCounts: Map<string, number>,
    createSlot: (cat: CategoryRecord) => RoomSlot,
    includeUnpublished = false,
  ): RoomSlot[] {
    const allocations = parsed.roomAllocations ?? [];
    const expectedTotalRooms = Array.from(requestedCounts.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    if (allocations.length !== expectedTotalRooms) {
      throw new BadRequestException(
        'Explicit roomAllocations count must match total requested rooms',
      );
    }

    const providedCounts = new Map<string, number>();
    let sumAdults = 0;
    let sumChildren = 0;
    let sumInfants = 0;

    const slots: RoomSlot[] = [];
    for (const alloc of allocations) {
      const cat = categoryById.get(alloc.roomCategoryId);
      if (!cat || (!includeUnpublished && cat.isPublished === false)) {
        throw new BadRequestException(
          `Room category not found or unavailable: ${alloc.roomCategoryId}`,
        );
      }
      const slot = createSlot(cat);
      if (alloc.assignedAdults + alloc.assignedChildren > slot.maxGuests) {
        throw new BadRequestException(
          `${cat.name} accommodates at most ${slot.maxGuests} guests (excluding infants)`,
        );
      }

      slot.assignedAdults = alloc.assignedAdults;
      slot.assignedChildren = alloc.assignedChildren;
      slot.assignedInfants = alloc.assignedInfants;
      slots.push(slot);

      providedCounts.set(
        alloc.roomCategoryId,
        (providedCounts.get(alloc.roomCategoryId) ?? 0) + 1,
      );
      sumAdults += alloc.assignedAdults;
      sumChildren += alloc.assignedChildren;
      sumInfants += alloc.assignedInfants;
    }

    for (const [categoryId, expectedCount] of requestedCounts.entries()) {
      if ((providedCounts.get(categoryId) ?? 0) !== expectedCount) {
        throw new BadRequestException(
          'Explicit roomAllocations categories must match requested room quantities',
        );
      }
    }

    if (
      sumAdults !== parsed.adults ||
      sumChildren !== parsed.children ||
      sumInfants !== parsed.infants
    ) {
      throw new BadRequestException(
        'Explicit roomAllocations guest counts must sum to total adults, children, and infants',
      );
    }

    return slots;
  }

  private computeRoomsBreakdown(
    roomSlots: RoomSlot[],
    nightsList: string[],
    activeOverrides: RateOverrideCandidate[],
    extraChildRate: number,
  ): {
    quotedRooms: QuotedRoomLine[];
    subtotalRooms: number;
    subtotalExtraGuests: number;
  } {
    const nights = nightsList.length;
    const quotedRooms: QuotedRoomLine[] = [];
    let subtotalRooms = 0;
    let subtotalExtraGuests = 0;

    for (const slot of roomSlots) {
      const baseAdultsCovered = Math.min(slot.assignedAdults, slot.baseGuests);
      const remainingBaseSlots = Math.max(
        0,
        slot.baseGuests - baseAdultsCovered,
      );
      const baseChildrenCovered = Math.min(
        slot.assignedChildren,
        remainingBaseSlots,
      );
      const extraAdultsCount = Math.max(
        0,
        slot.assignedAdults - baseAdultsCovered,
      );
      const extraChildrenCount = Math.max(
        0,
        slot.assignedChildren - baseChildrenCovered,
      );

      const nightlyBreakdown: RoomNightBreakdown[] = [];
      let roomSubtotal = 0;
      let extraGuestsSubtotal = 0;

      for (const date of nightsList) {
        const override = activeOverrides.find(
          (ov) =>
            ov.categoryId === slot.roomCategoryId &&
            ov.startIso <= date &&
            ov.endIso >= date,
        );

        if (
          override &&
          override.minNights !== null &&
          override.minNights !== undefined &&
          nights < override.minNights
        ) {
          throw new BadRequestException(
            `Selected dates include "${override.name}" which requires a minimum stay of ${override.minNights} nights`,
          );
        }

        const baseRate = round2(
          override ? Number(override.nightlyRate) : slot.baseRate,
        );
        const extraAdultRate = round2(
          override &&
            override.extraGuestRate !== null &&
            override.extraGuestRate !== undefined
            ? Number(override.extraGuestRate)
            : slot.extraGuestRate,
        );
        const extraAdultsAmount = round2(extraAdultsCount * extraAdultRate);
        const extraChildrenAmount = round2(extraChildrenCount * extraChildRate);
        const nightRoomTotal = round2(
          baseRate + extraAdultsAmount + extraChildrenAmount,
        );

        roomSubtotal = round2(roomSubtotal + baseRate);
        extraGuestsSubtotal = round2(
          extraGuestsSubtotal + extraAdultsAmount + extraChildrenAmount,
        );

        nightlyBreakdown.push({
          date,
          baseRate,
          extraAdultsCount,
          extraAdultRate,
          extraAdultsAmount,
          extraChildrenCount,
          extraChildRate,
          extraChildrenAmount,
          nightRoomTotal,
          rateOverrideId: override?.id ?? null,
          rateOverrideName: override?.name ?? null,
        });
      }

      const lineTotal = round2(roomSubtotal + extraGuestsSubtotal);
      subtotalRooms = round2(subtotalRooms + roomSubtotal);
      subtotalExtraGuests = round2(subtotalExtraGuests + extraGuestsSubtotal);

      quotedRooms.push({
        roomCategoryId: slot.roomCategoryId,
        categorySlug: slot.categorySlug,
        categoryName: slot.categoryName,
        assignedAdults: slot.assignedAdults,
        assignedChildren: slot.assignedChildren,
        assignedInfants: slot.assignedInfants,
        baseGuests: slot.baseGuests,
        maxGuests: slot.maxGuests,
        roomSubtotal,
        extraGuestsSubtotal,
        lineTotal,
        nightlyBreakdown,
      });
    }

    return { quotedRooms, subtotalRooms, subtotalExtraGuests };
  }

  private computeMealsBreakdown(
    roomSlots: RoomSlot[],
    selectedMealPlan: MealPlanRecord | null,
    pricingTier: PricingTier,
    nights: number,
    defaultChildDiscountPct: number,
  ): QuotedMealsBreakdown {
    const perRoom: QuotedRoomMealBreakdown[] = [];
    let subtotalMeals = 0;

    for (const slot of roomSlots) {
      const includedPlan = slot.defaultMealPlan;
      const includedCode: MealPlanCode = includedPlan?.code ?? 'RO';
      const includedPrice = getMealPlanTierPrice(includedPlan, pricingTier);

      const effectivePlan = selectedMealPlan ?? includedPlan ?? null;
      const selectedCode: MealPlanCode = effectivePlan?.code ?? 'RO';
      const selectedPrice = getMealPlanTierPrice(effectivePlan, pricingTier);

      const rawChildDiscount = effectivePlan?.childDiscountPct;
      const childMealDiscountPct =
        rawChildDiscount !== null && rawChildDiscount !== undefined
          ? Number(rawChildDiscount)
          : defaultChildDiscountPct;

      const adultDeltaPerNight = round2(
        Math.max(0, selectedPrice - includedPrice),
      );
      const childDeltaPerNight = round2(
        adultDeltaPerNight * (1 - childMealDiscountPct / 100),
      );

      const roomMealsTotal = round2(
        (slot.assignedAdults * adultDeltaPerNight +
          slot.assignedChildren * childDeltaPerNight) *
          nights,
      );
      subtotalMeals = round2(subtotalMeals + roomMealsTotal);

      perRoom.push({
        roomCategoryId: slot.roomCategoryId,
        categoryName: slot.categoryName,
        includedMealPlanCode: includedCode,
        includedMealPlanPricePerAdultPerNight: round2(includedPrice),
        selectedMealPlanCode: selectedCode,
        selectedMealPlanPricePerAdultPerNight: round2(selectedPrice),
        adultDeltaPerNight,
        childDeltaPerNight,
        childMealDiscountPct,
        assignedAdults: slot.assignedAdults,
        assignedChildren: slot.assignedChildren,
        assignedInfants: slot.assignedInfants,
        nights,
        lineTotal: roomMealsTotal,
      });
    }

    let resolvedHeaderPlan: MealPlanRecord | null = selectedMealPlan;
    if (!resolvedHeaderPlan && roomSlots.length > 0) {
      const firstDefault = roomSlots[0].defaultMealPlan;
      if (
        firstDefault &&
        roomSlots.every((slot) => slot.defaultMealPlan?.id === firstDefault.id)
      ) {
        resolvedHeaderPlan = firstDefault;
      }
    }

    return {
      selectedMealPlanId: resolvedHeaderPlan?.id ?? null,
      selectedMealPlanCode: resolvedHeaderPlan?.code ?? null,
      selectedMealPlanName: resolvedHeaderPlan?.name ?? null,
      subtotalMeals,
      perRoom,
    };
  }

  private computeExtrasBreakdown(
    requestedExtras: QuoteRequest['extras'],
    extraServices: ExtraServiceRecord[],
    pricingTier: PricingTier,
    nights: number,
    payingGuests: number,
  ): {
    quotedExtras: QuotedExtraLine[];
    subtotalExtras: number;
    taxableExtrasSubtotal: number;
  } {
    const extraServiceById = new Map(extraServices.map((e) => [e.id, e]));
    const quotedExtras: QuotedExtraLine[] = [];
    let subtotalExtras = 0;
    let taxableExtrasSubtotal = 0;

    for (const sel of requestedExtras) {
      const extra = extraServiceById.get(sel.extraServiceId);
      if (!extra || extra.isActive === false) {
        throw new BadRequestException(
          `Extra service not found or unavailable: ${sel.extraServiceId}`,
        );
      }

      const trimmedNotes = sel.notes?.trim() ?? '';
      if (extra.requiresNotes && trimmedNotes.length === 0) {
        throw new BadRequestException(
          `Notes are required for extra service "${extra.name}"`,
        );
      }

      const unitPrice = round2(
        Number(pricingTier === 'RESIDENT' ? extra.priceLkr : extra.priceUsd),
      );

      let multiplier = sel.quantity;
      if (extra.pricingMode === 'PER_NIGHT') {
        multiplier = sel.quantity * nights;
      } else if (extra.pricingMode === 'PER_GUEST') {
        multiplier = sel.quantity * payingGuests;
      } else if (extra.pricingMode === 'PER_GUEST_PER_NIGHT') {
        multiplier = sel.quantity * payingGuests * nights;
      }

      const isReturnTrip = Boolean(
        extra.supportsReturnOption && sel.isReturnTrip,
      );
      if (isReturnTrip) {
        multiplier *= 2;
      }

      const lineTotal = round2(unitPrice * multiplier);
      subtotalExtras = round2(subtotalExtras + lineTotal);
      if (extra.applyServiceCharge) {
        taxableExtrasSubtotal = round2(taxableExtrasSubtotal + lineTotal);
      }

      quotedExtras.push({
        extraServiceId: extra.id,
        slug: extra.slug,
        name: extra.name,
        category: extra.category,
        pricingMode: extra.pricingMode,
        quantity: sel.quantity,
        isReturnTrip,
        scheduledDate: sel.scheduledDate ?? null,
        notes: trimmedNotes.length > 0 ? trimmedNotes : null,
        applyServiceCharge: extra.applyServiceCharge,
        unitPrice,
        multiplier,
        lineTotal,
      });
    }

    return { quotedExtras, subtotalExtras, taxableExtrasSubtotal };
  }

  private async resolveSelectedMealPlan(
    parsed: QuoteRequest,
    pricingTier: PricingTier,
  ): Promise<MealPlanRecord | null> {
    if (!parsed.mealPlanId && !parsed.mealPlanCode) {
      return null;
    }

    let plan: MealPlanRecord | null = null;
    if (parsed.mealPlanId) {
      plan =
        typeof this.prisma.mealPlan.findUnique === 'function'
          ? await this.prisma.mealPlan.findUnique({
              where: { id: parsed.mealPlanId },
            })
          : await this.prisma.mealPlan.findFirst({
              where: { id: parsed.mealPlanId },
            });
    } else if (parsed.mealPlanCode) {
      plan =
        typeof this.prisma.mealPlan.findFirst === 'function'
          ? await this.prisma.mealPlan.findFirst({
              where: { code: parsed.mealPlanCode },
            })
          : await this.prisma.mealPlan.findUnique({
              where: { code: parsed.mealPlanCode },
            });
    }

    if (!plan || plan.isActive === false) {
      throw new BadRequestException('Selected meal plan is not available');
    }
    if (
      parsed.mealPlanId &&
      parsed.mealPlanCode &&
      plan.code !== parsed.mealPlanCode
    ) {
      throw new BadRequestException(
        'Selected mealPlanId does not match mealPlanCode',
      );
    }
    if (plan.applicableTier !== 'BOTH' && plan.applicableTier !== pricingTier) {
      throw new BadRequestException(
        `Meal plan ${plan.code} is not available for ${pricingTier} tier`,
      );
    }

    return plan;
  }

  private async resolvePromoCode(
    rawCode: string | undefined,
    pricingTier: PricingTier,
    nights: number,
    todayDate: string,
    discountableSubtotal: number,
    displayCurrency: DisplayCurrency,
    exchangeRateUsed: number,
    skipPromoLimits = false,
  ): Promise<QuotedPromoSummary | null> {
    const trimmed = rawCode?.trim();
    if (!trimmed) {
      return null;
    }

    const normalized = trimmed.toUpperCase();
    const promo =
      typeof this.prisma.promoCode.findFirst === 'function'
        ? await this.prisma.promoCode.findFirst({
            where: { code: { equals: normalized, mode: 'insensitive' } },
          })
        : await this.prisma.promoCode.findUnique({
            where: { code: normalized },
          });

    if (!promo) {
      throw new BadRequestException(INVALID_PROMO_MESSAGE);
    }

    if (!skipPromoLimits) {
      if (!promo.isActive) {
        throw new BadRequestException(INVALID_PROMO_MESSAGE);
      }

      const validFrom = toIsoDateString(promo.validFrom);
      const validTo = toIsoDateString(promo.validTo);
      if (todayDate < validFrom || todayDate > validTo) {
        throw new BadRequestException(INVALID_PROMO_MESSAGE);
      }

      if (
        promo.applicableTier !== 'BOTH' &&
        promo.applicableTier !== pricingTier
      ) {
        throw new BadRequestException(INVALID_PROMO_MESSAGE);
      }

      if (
        promo.minNights !== null &&
        promo.minNights !== undefined &&
        nights < promo.minNights
      ) {
        throw new BadRequestException(INVALID_PROMO_MESSAGE);
      }

      if (
        promo.maxUses !== null &&
        promo.maxUses !== undefined &&
        promo.usedCount >= promo.maxUses
      ) {
        throw new BadRequestException(INVALID_PROMO_MESSAGE);
      }
    }

    const value = Number(promo.discountValue);
    let rawDiscount = 0;
    if (promo.discountType === 'PERCENT') {
      rawDiscount = round2((discountableSubtotal * value) / 100);
    } else if (promo.discountType === 'FIXED_USD') {
      rawDiscount =
        displayCurrency === 'USD'
          ? round2(value)
          : round2(value * exchangeRateUsed);
    } else if (promo.discountType === 'FIXED_LKR') {
      rawDiscount =
        displayCurrency === 'LKR'
          ? round2(value)
          : round2(value / exchangeRateUsed);
    }

    const discountAmount = round2(
      Math.min(discountableSubtotal, Math.max(0, rawDiscount)),
    );

    return {
      id: promo.id,
      code: promo.code,
      description: promo.description,
      discountType: promo.discountType,
      discountValue: value,
      discountAmount,
    };
  }

  async calculateQuote(
    input: QuoteRequest | unknown,
    options?: {
      now?: Date;
      skipSameDayCutoff?: boolean;
      includeUnpublished?: boolean;
      skipPromoLimits?: boolean;
    },
  ): Promise<BookingQuote> {
    const parsed = parseOrThrow(QuoteRequestSchema, input);
    const nights = diffNights(parsed.checkInDate, parsed.checkOutDate);
    const now = options?.now ?? new Date();

    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    if (nights < setting.minNights || nights > setting.maxNights) {
      throw new BadRequestException(
        `Stay duration must be between ${setting.minNights} and ${setting.maxNights} nights`,
      );
    }

    const today = getTodayInTimezone(setting.timezone, now);
    if (
      !options?.skipSameDayCutoff &&
      !isSameDayBookable(
        parsed.checkInDate,
        setting.sameDayCutoffHour,
        setting.timezone,
        now,
      )
    ) {
      if (parsed.checkInDate < today.date) {
        throw new BadRequestException('Check-in date cannot be in the past');
      }
      throw new BadRequestException(
        `Same-day bookings close at ${String(setting.sameDayCutoffHour).padStart(2, '0')}:00 ${setting.timezone}`,
      );
    }

    const exchangeRateUsed = Number(setting.usdToLkrRate);
    if (!(exchangeRateUsed > 0)) {
      throw new BadRequestException('Invalid usdToLkrRate configured');
    }

    const pricingTier: PricingTier =
      setting.enableResidentTier && parsed.countryCode.toUpperCase() === 'LK'
        ? 'RESIDENT'
        : 'INTERNATIONAL';
    const displayCurrency: DisplayCurrency =
      pricingTier === 'RESIDENT' ? 'LKR' : 'USD';
    const secondaryCurrency: DisplayCurrency =
      displayCurrency === 'LKR' ? 'USD' : 'LKR';

    const uniqueCategoryIds = Array.from(
      new Set([
        ...parsed.rooms.map((r) => r.roomCategoryId),
        ...(parsed.roomAllocations ?? []).map((r) => r.roomCategoryId),
      ]),
    );
    const nightsList = eachNight(parsed.checkInDate, parsed.checkOutDate);
    const lastNight = nightsList[nightsList.length - 1];
    const uniqueExtraIds = Array.from(
      new Set(parsed.extras.map((e) => e.extraServiceId)),
    );

    const [categories, rawOverrides, selectedMealPlan, extraServices] =
      await Promise.all([
        this.prisma.roomCategory.findMany({
          where: {
            id: { in: uniqueCategoryIds },
            ...(options?.includeUnpublished ? {} : { isPublished: true }),
          },
          include: {
            intlDefaultMealPlan: true,
            localDefaultMealPlan: true,
          },
        }),
        this.prisma.rateOverride.findMany({
          where: {
            categoryId: { in: uniqueCategoryIds },
            tier: pricingTier,
            isActive: true,
            startDate: { lte: toUtcCalendarDate(lastNight) },
            endDate: { gte: toUtcCalendarDate(parsed.checkInDate) },
          },
          orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        }),
        this.resolveSelectedMealPlan(parsed, pricingTier),
        uniqueExtraIds.length > 0
          ? this.prisma.extraService.findMany({
              where: { id: { in: uniqueExtraIds } },
            })
          : Promise.resolve([]),
      ]);

    const categoryById = new Map<string, CategoryRecord>(
      categories.map((c) => [c.id, c as unknown as CategoryRecord]),
    );
    const roomSlots = this.buildRoomSlots(
      parsed,
      categoryById,
      pricingTier,
      Boolean(options?.includeUnpublished),
    );

    const activeOverrides: RateOverrideCandidate[] = rawOverrides
      .filter((ov) => ov.isActive !== false && ov.tier === pricingTier)
      .map((ov) => ({
        ...ov,
        startIso: toIsoDateString(ov.startDate),
        endIso: toIsoDateString(ov.endDate),
        createdTime: ov.createdAt ? new Date(ov.createdAt).getTime() : 0,
      }))
      .sort((a, b) => {
        if (b.priority !== a.priority) {
          return b.priority - a.priority;
        }
        return b.createdTime - a.createdTime;
      });

    const extraChildRate = round2(
      Number(
        pricingTier === 'RESIDENT'
          ? setting.extraChildBedRateLkr
          : setting.extraChildBedRateUsd,
      ),
    );

    const { quotedRooms, subtotalRooms, subtotalExtraGuests } =
      this.computeRoomsBreakdown(
        roomSlots,
        nightsList,
        activeOverrides,
        extraChildRate,
      );

    const meals = this.computeMealsBreakdown(
      roomSlots,
      selectedMealPlan,
      pricingTier,
      nights,
      Number(setting.childMealDiscountPct),
    );

    const discountableSubtotal = round2(
      subtotalRooms + subtotalExtraGuests + meals.subtotalMeals,
    );
    const promo = await this.resolvePromoCode(
      parsed.promoCode,
      pricingTier,
      nights,
      today.date,
      discountableSubtotal,
      displayCurrency,
      exchangeRateUsed,
      Boolean(options?.skipPromoLimits),
    );
    const discountAmount = promo?.discountAmount ?? 0;

    const { quotedExtras, subtotalExtras, taxableExtrasSubtotal } =
      this.computeExtrasBreakdown(
        parsed.extras,
        extraServices as unknown as ExtraServiceRecord[],
        pricingTier,
        nights,
        parsed.adults + parsed.children,
      );

    const serviceChargePct = Number(
      pricingTier === 'RESIDENT'
        ? setting.residentServiceChargePct
        : setting.internationalServiceChargePct,
    );
    const taxableBase = round2(
      Math.max(
        0,
        subtotalRooms +
          subtotalExtraGuests +
          meals.subtotalMeals -
          discountAmount +
          taxableExtrasSubtotal,
      ),
    );
    const serviceChargeAmount = round2((taxableBase * serviceChargePct) / 100);
    const totalAmount = round2(
      subtotalRooms +
        subtotalExtraGuests +
        meals.subtotalMeals -
        discountAmount +
        subtotalExtras +
        serviceChargeAmount,
    );

    const secondaryCurrencyTotal =
      pricingTier === 'RESIDENT'
        ? round2(totalAmount / exchangeRateUsed)
        : Math.round(totalAmount * exchangeRateUsed);

    return {
      checkInDate: parsed.checkInDate,
      checkOutDate: parsed.checkOutDate,
      nights,
      countryCode: parsed.countryCode.toUpperCase(),
      pricingTier,
      displayCurrency,
      secondaryCurrency,
      exchangeRateUsed,
      adults: parsed.adults,
      children: parsed.children,
      infants: parsed.infants,
      rooms: quotedRooms,
      meals,
      extras: quotedExtras,
      promo,
      subtotalRooms,
      subtotalExtraGuests,
      subtotalMeals: meals.subtotalMeals,
      subtotalExtras,
      discountAmount,
      serviceChargePct,
      serviceChargeAmount,
      totalAmount,
      secondaryCurrencyTotal,
    };
  }
}
