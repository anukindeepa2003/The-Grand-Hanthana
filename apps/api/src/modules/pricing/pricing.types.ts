import type {
  DisplayCurrency,
  ExtraCategory,
  ExtraPricingMode,
  MealPlanCode,
  PricingTier,
  PromoDiscountType,
} from '@prisma/client';

export interface RoomNightBreakdown {
  date: string;
  baseRate: number;
  extraAdultsCount: number;
  extraAdultRate: number;
  extraAdultsAmount: number;
  extraChildrenCount: number;
  extraChildRate: number;
  extraChildrenAmount: number;
  nightRoomTotal: number;
  rateOverrideId: string | null;
  rateOverrideName: string | null;
}

export interface QuotedRoomLine {
  roomCategoryId: string;
  categorySlug: string;
  categoryName: string;
  assignedAdults: number;
  assignedChildren: number;
  assignedInfants: number;
  baseGuests: number;
  maxGuests: number;
  roomSubtotal: number;
  extraGuestsSubtotal: number;
  lineTotal: number;
  nightlyBreakdown: RoomNightBreakdown[];
}

export interface QuotedRoomMealBreakdown {
  roomCategoryId: string;
  categoryName: string;
  includedMealPlanCode: MealPlanCode;
  includedMealPlanPricePerAdultPerNight: number;
  selectedMealPlanCode: MealPlanCode;
  selectedMealPlanPricePerAdultPerNight: number;
  adultDeltaPerNight: number;
  childDeltaPerNight: number;
  childMealDiscountPct: number;
  assignedAdults: number;
  assignedChildren: number;
  assignedInfants: number;
  nights: number;
  lineTotal: number;
}

export interface QuotedMealsBreakdown {
  selectedMealPlanId: string | null;
  selectedMealPlanCode: MealPlanCode | null;
  selectedMealPlanName: string | null;
  subtotalMeals: number;
  perRoom: QuotedRoomMealBreakdown[];
}

export interface QuotedExtraLine {
  extraServiceId: string;
  slug: string;
  name: string;
  category: ExtraCategory;
  pricingMode: ExtraPricingMode;
  quantity: number;
  isReturnTrip: boolean;
  scheduledDate: string | null;
  notes: string | null;
  applyServiceCharge: boolean;
  unitPrice: number;
  multiplier: number;
  lineTotal: number;
}

export interface QuotedPromoSummary {
  id: string;
  code: string;
  description: string;
  discountType: PromoDiscountType;
  discountValue: number;
  discountAmount: number;
}

export interface BookingQuote {
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  countryCode: string;
  pricingTier: PricingTier;
  displayCurrency: DisplayCurrency;
  secondaryCurrency: DisplayCurrency;
  exchangeRateUsed: number;
  adults: number;
  children: number;
  infants: number;
  rooms: QuotedRoomLine[];
  meals: QuotedMealsBreakdown;
  extras: QuotedExtraLine[];
  promo: QuotedPromoSummary | null;
  subtotalRooms: number;
  subtotalExtraGuests: number;
  subtotalMeals: number;
  subtotalExtras: number;
  discountAmount: number;
  serviceChargePct: number;
  serviceChargeAmount: number;
  totalAmount: number;
  secondaryCurrencyTotal: number;
}
