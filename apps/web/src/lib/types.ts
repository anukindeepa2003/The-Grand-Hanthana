import type { ThemeTokens } from '@hanthana/shared';

export interface MediaAssetDto {
  id: string;
  storagePath: string;
  mediumPath: string;
  thumbPath: string;
  altText: string;
  width?: number;
  height?: number;
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  tripadvisor?: string;
  bookingComPropertyUrl?: string;
  airbnbUrl?: string;
  expediaUrl?: string;
}

export interface PublicSiteSettings {
  propertyName: string;
  tagline: string;
  address: string;
  elevationLabel: string;
  establishedYear: string;
  phoneLandline: string;
  phoneMobile: string;
  whatsappNumber: string;
  email: string;
  googleMapsEmbedUrl: string;
  latitude: number;
  longitude: number;
  socialLinksJson: SocialLinks;
  timezone: string;
  checkInTime: string;
  checkOutTime: string;
  sameDayCutoffHour: number;
  minNights: number;
  maxNights: number;
  pendingHoldHours: number;
  directBookingEnabled: boolean;
  otaLinksAdminEnabled: boolean;
  otaFallbackEnabled: boolean;
  enableResidentTier: boolean;
  usdToLkrRate: number;
  residentServiceChargePct: number;
  internationalServiceChargePct: number;
  freeChildMaxAge: number;
  childMealDiscountMaxAge: number;
  childMealDiscountPct: number;
  extraChildBedRateUsd: number;
  extraChildBedRateLkr: number;
  whatsappGuestInquiryTemplate: string;
  themeTokensJson: ThemeTokens;
  defaultMetaTitle: string;
  defaultMetaDescription: string;
  ga4MeasurementId: string | null;
  gscVerificationToken: string | null;
  turnstileSiteKey: string | null;
  turnstileEnabled: boolean;
}

export interface MenuShowcaseCard {
  title: string;
  subtitle?: string;
  href: string;
  imageUrl: string;
  imageAlt: string;
}

export interface MenuShowcaseData {
  eyebrow?: string;
  featuredCard: MenuShowcaseCard;
  topCard: MenuShowcaseCard;
  bottomCard: MenuShowcaseCard;
}

export interface BootstrapData {
  settings: PublicSiteSettings;
  themeTokens: ThemeTokens;
  pages: Array<{ slug: string; metaTitle: string }>;
  menuShowcase?: MenuShowcaseData | null;
}

export interface CmsSectionDto {
  id: string;
  sectionKey: string;
  sortOrder: number;
  isVisible: boolean;
  contentJson: Record<string, unknown>;
}

export interface CmsPageData {
  id: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  ogImage?: MediaAssetDto | null;
  sections: CmsSectionDto[];
  resolvedMedia?: Record<string, MediaAssetDto>;
}

export interface MealPlanDto {
  id: string;
  code: 'RO' | 'BB' | 'HB' | 'FB';
  name: string;
  description: string;
  applicableTier: 'BOTH' | 'RESIDENT' | 'INTERNATIONAL';
  pricePerAdultPerNightUsd: number;
  pricePerAdultPerNightLkr: number;
  childDiscountPct: number;
  sortOrder: number;
}

export interface ExtraServiceDto {
  id: string;
  slug: string;
  name: string;
  category: 'ACTIVITY' | 'TRANSPORT' | 'ROOM_EXTRA';
  description: string;
  pricingMode: 'PER_STAY' | 'PER_NIGHT' | 'PER_GUEST' | 'PER_GUEST_PER_NIGHT';
  priceUsd: number;
  priceLkr: number;
  applyServiceCharge: boolean;
  requiresNotes: boolean;
  supportsReturnOption: boolean;
  image?: MediaAssetDto | null;
  sortOrder: number;
}

export interface PublicRoomCategory {
  id: string;
  slug: string;
  name: string;
  badgeLabel: string;
  shortDescription: string;
  fullDescription: string;
  sizeSqm: number;
  bedConfig: string;
  viewLabel: string;
  amenitiesJson: Array<{ iconKey: string; label: string }>;
  includedPerksJson: string[];
  intlBaseRateUsd: number;
  intlBaseGuests: number;
  intlMaxGuests: number;
  intlExtraGuestRateUsd: number;
  intlDefaultMealPlan?: MealPlanDto | null;
  localBaseRateLkr: number;
  localBaseGuests: number;
  localMaxGuests: number;
  localExtraGuestRateLkr: number;
  localDefaultMealPlan?: MealPlanDto | null;
  bookingComUrl: string | null;
  otaToggleEnabled: boolean;
  featuredImage?: MediaAssetDto | null;
  galleryImages?: MediaAssetDto[];
  activeUnitCount: number;
  sortOrder: number;
  metaTitle: string;
  metaDescription: string;
}

export interface PublicExperience {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: 'FACILITY' | 'EXPERIENCE';
  summary: string;
  descriptionMarkdown: string;
  durationLabel: string;
  priceNote: string;
  heroImage?: MediaAssetDto | null;
  galleryImages?: MediaAssetDto[];
  sortOrder: number;
  metaTitle: string;
  metaDescription: string;
}

export interface PublicAttraction {
  id: string;
  name: string;
  distanceKm: number;
  driveTimeLabel: string;
  description: string;
  image?: MediaAssetDto | null;
  sortOrder: number;
}

export interface PublicGalleryItem {
  id: string;
  category: 'PROPERTY' | 'ROOMS' | 'DINING' | 'SURROUNDINGS';
  caption: string;
  isFeatured: boolean;
  sortOrder: number;
  mediaAsset?: MediaAssetDto | null;
}

export interface PublicTestimonial {
  id: string;
  guestName: string;
  originCountry: string;
  sourceLabel: string;
  roomLabel: string;
  rating: number;
  quote: string;
  avatarMedia?: MediaAssetDto | null;
  sortOrder: number;
}

export interface PublicFaqItem {
  id: string;
  pageScope: 'HOME' | 'BOOKING' | 'CONTACT';
  question: string;
  answer: string;
  sortOrder: number;
}

export interface CalendarAvailabilityResponse {
  timezone: string;
  sameDayCutoffHour: number;
  todayDate: string;
  sameDayBookable: boolean;
  totalActiveUnits: number;
  days: Array<{
    date: string;
    status: 'DISABLED' | 'AVAILABLE' | 'PARTIAL' | 'FULLY_BOOKED';
    occupiedUnits: number;
    totalUnits: number;
    availableUnits: number;
  }>;
  units: Array<{
    unitId: string;
    unitCode: string;
    displayName: string;
    categoryId: string;
    categoryName: string;
    categorySlug: string;
    occupiedIntervals: Array<{ start: string; end: string }>;
  }>;
}

export interface BookingQuote {
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  infants: number;
  countryCode: string;
  pricingTier: 'RESIDENT' | 'INTERNATIONAL';
  displayCurrency: 'LKR' | 'USD';
  secondaryCurrency: 'LKR' | 'USD';
  exchangeRateUsed: number;
  rooms: Array<{
    roomCategoryId: string;
    categorySlug: string;
    categoryName: string;
    assignedAdults: number;
    assignedChildren: number;
    assignedInfants: number;
    baseGuests: number;
    maxGuests: number;
    roomTotal: number;
    extraGuestsTotal: number;
    mealTotal: number;
    lineTotal: number;
  }>;
  mealPlan: { id: string; code: string; name: string } | null;
  extras: Array<{
    extraServiceId: string;
    name: string;
    quantity: number;
    isReturnTrip: boolean;
    unitPrice: number;
    lineTotal: number;
  }>;
  promo: { code: string; discountAmount: number; description: string } | null;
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

export interface GuestBookingStatus {
  bookingRef: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  infants: number;
  pricingTier: 'RESIDENT' | 'INTERNATIONAL';
  displayCurrency: 'LKR' | 'USD';
  totalAmount: number;
  holdExpiresAt: string | null;
  specialRequests: string | null;
  arrivalTimeNote: string | null;
  guestName: string;
  rooms: Array<{
    categoryName: string;
    unitName: string;
    assignedAdults: number;
    assignedChildren: number;
    assignedInfants: number;
    lineTotal: number;
  }>;
  extras: Array<{
    name: string;
    quantity: number;
    isReturnTrip: boolean;
    lineTotal: number;
  }>;
  guestWhatsappLink: string | null;
}
