import { randomBytes } from 'node:crypto';
import {
  DEFAULT_THEME_TOKENS,
  type CmsSectionContent,
  type CmsSectionKey,
  type SocialLinks,
  type ThemeTokens,
} from '@hanthana/shared';

export interface SeedSiteSetting {
  id: 'default';
  propertyName: string;
  tagline: string;
  address: string;
  elevationLabel: string;
  establishedYear: number;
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
  maxActivePendingPerGuest: number;
  includePendingInIcalExport: boolean;
  icalPollIntervalMinutes: number;
  turnstileSiteKey: string | null;
  turnstileSecretEncrypted: string | null;
  directBookingEnabled: boolean;
  otaLinksAdminEnabled: boolean;
  otaFallbackEnabled: boolean;
  otaFallbackFailureThreshold: number;
  enableResidentTier: boolean;
  usdToLkrRate: number;
  residentServiceChargePct: number;
  internationalServiceChargePct: number;
  freeChildMaxAge: number;
  childMealDiscountMaxAge: number;
  childMealDiscountPct: number;
  extraChildBedRateUsd: number;
  extraChildBedRateLkr: number;
  whatsappConfirmTemplate: string;
  whatsappDeclineTemplate: string;
  whatsappGuestInquiryTemplate: string;
  emailBookingReceivedSubject: string;
  emailBookingReceivedBody: string;
  emailBookingApprovedSubject: string;
  emailBookingApprovedBody: string;
  emailBookingDeclinedSubject: string;
  emailBookingDeclinedBody: string;
  themeTokensJson: ThemeTokens;
  defaultMetaTitle: string;
  defaultMetaDescription: string;
  defaultOgImageId: string | null;
  ga4MeasurementId: string | null;
  gscVerificationToken: string | null;
}

export interface SeedMealPlan {
  code: 'RO' | 'BB' | 'HB' | 'FB';
  name: string;
  description: string;
  applicableTier: 'BOTH' | 'RESIDENT' | 'INTERNATIONAL';
  pricePerAdultPerNightUsd: number;
  pricePerAdultPerNightLkr: number;
  childDiscountPct: number;
  isActive: boolean;
  sortOrder: number;
}

export interface SeedRoomUnit {
  unitCode: string;
  displayName: string;
  floorLabel: string;
  notes: string | null;
  isActive: boolean;
  directBookingPaused: boolean;
  exportChannelLabel: string;
  exportToken: string;
}

export interface SeedMediaAsset {
  id: string;
  originalFilename: string;
  storagePath: string;
  thumbPath: string;
  mediumPath: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  altText: string;
}

export interface SeedGalleryItem {
  id: string;
  mediaAssetId: string;
  category: 'PROPERTY' | 'ROOMS' | 'DINING' | 'SURROUNDINGS';
  caption: string;
  sortOrder: number;
  isFeatured: boolean;
  isPublished: boolean;
}

export interface SeedRoomCategory {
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
  intlDefaultMealPlanCode: 'RO' | 'BB' | 'HB' | 'FB';
  localBaseRateLkr: number;
  localBaseGuests: number;
  localMaxGuests: number;
  localExtraGuestRateLkr: number;
  localDefaultMealPlanCode: 'RO' | 'BB' | 'HB' | 'FB';
  bookingComUrl: string;
  otaToggleEnabled: boolean;
  featuredImageId: string;
  galleryImageIds: string[];
  sortOrder: number;
  isPublished: boolean;
  metaTitle: string;
  metaDescription: string;
  units: SeedRoomUnit[];
}

export interface SeedExtraService {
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
  imageId?: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface SeedExperience {
  slug: string;
  title: string;
  subtitle: string;
  category: 'FACILITY' | 'EXPERIENCE';
  summary: string;
  descriptionMarkdown: string;
  durationLabel: string;
  priceNote: string;
  heroImageId: string;
  galleryImageIds: string[];
  sortOrder: number;
  isPublished: boolean;
  metaTitle: string;
  metaDescription: string;
}

export interface SeedAttraction {
  id: string;
  name: string;
  distanceKm: number;
  driveTimeLabel: string;
  description: string;
  imageId: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface SeedTestimonial {
  id: string;
  guestName: string;
  originCountry: string;
  sourceLabel: string;
  roomLabel: string;
  rating: number;
  quote: string;
  avatarMediaId?: string | null;
  sortOrder: number;
  isPublished: boolean;
}

export interface SeedFaqItem {
  id: string;
  pageScope: 'HOME' | 'BOOKING' | 'CONTACT';
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface SeedCmsSection<K extends CmsSectionKey = CmsSectionKey> {
  sectionKey: K;
  sortOrder: number;
  isVisible: boolean;
  contentJson: CmsSectionContent<K>;
}

export interface SeedCmsPage {
  slug: string;
  metaTitle: string;
  metaDescription: string;
  sections: SeedCmsSection[];
}

export interface VerifiedSeedData {
  mediaAssets: SeedMediaAsset[];
  galleryItems: SeedGalleryItem[];
  siteSetting: SeedSiteSetting;
  mealPlans: SeedMealPlan[];
  roomCategories: SeedRoomCategory[];
  extraServices: SeedExtraService[];
  experiences: SeedExperience[];
  attractions: SeedAttraction[];
  testimonials: SeedTestimonial[];
  faqItems: SeedFaqItem[];
  cmsPages: SeedCmsPage[];
}

function seedUuid(group: number, index: number): string {
  const g = String(group).padStart(4, '0');
  const i = String(index).padStart(8, '0');
  return `10000000-0000-4000-8000-${g}${i}`;
}

function makeExportToken(): string {
  return randomBytes(32).toString('hex');
}

function makeSection<K extends CmsSectionKey>(
  sectionKey: K,
  sortOrder: number,
  contentJson: CmsSectionContent<K>,
): SeedCmsSection<K> {
  return {
    sectionKey,
    sortOrder,
    isVisible: true,
    contentJson,
  };
}

export function buildSeedData(): VerifiedSeedData {
  const MEDIA = {
    heroHanthana: seedUuid(4, 1),
    aboutHero: seedUuid(4, 2),
    hospitality: seedUuid(4, 3),
    roomGrand: seedUuid(4, 4),
    roomDeluxe: seedUuid(4, 5),
    roomSuperior: seedUuid(4, 6),
    roomFamily: seedUuid(4, 7),
    roomTwinBrown: seedUuid(4, 8),
    roomTwinNonView: seedUuid(4, 9),
    valleySunrise: seedUuid(4, 10),
    kandyDancer: seedUuid(4, 11),
    kandyTusker: seedUuid(4, 12),
    kandyTemple: seedUuid(4, 13),
    teaHarvest: seedUuid(4, 14),
    terraceDining: seedUuid(4, 15),
  } as const;

  const mediaAssets: SeedMediaAsset[] = [
    {
      id: MEDIA.heroHanthana,
      originalFilename: 'hero-mountain.jpg',
      storagePath: '/images/seed/hero-hanthana.webp',
      mediumPath: '/images/seed/hero-hanthana.webp',
      thumbPath: '/images/seed/hero-hanthana.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 149918,
      altText: 'Golden sunrise over emerald Ceylon tea estates and misty Hanthana peaks',
    },
    {
      id: MEDIA.aboutHero,
      originalFilename: 'about-hero.jpg',
      storagePath: '/images/seed/about-hero.webp',
      mediumPath: '/images/seed/about-hero.webp',
      thumbPath: '/images/seed/about-hero.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 720,
      sizeBytes: 70466,
      altText: 'Sea of morning clouds drifting over Hanthana mountains above Kandy',
    },
    {
      id: MEDIA.hospitality,
      originalFilename: 'hospitality.jpg',
      storagePath: '/images/seed/about-story.webp',
      mediumPath: '/images/seed/about-story.webp',
      thumbPath: '/images/seed/about-story.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 97172,
      altText: 'Warm colonial timber lounge and Kandyan hospitality at The Grand Hanthana',
    },
    {
      id: MEDIA.roomGrand,
      originalFilename: 'room-grand.jpg',
      storagePath: '/images/seed/room-1.webp',
      mediumPath: '/images/seed/room-1.webp',
      thumbPath: '/images/seed/room-1.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 740,
      sizeBytes: 75652,
      altText: 'Grand Deluxe Family Suite with timber beams, soaking tub, and panoramic balcony',
    },
    {
      id: MEDIA.roomDeluxe,
      originalFilename: 'room-deluxe.jpg',
      storagePath: '/images/seed/room-2.webp',
      mediumPath: '/images/seed/room-2.webp',
      thumbPath: '/images/seed/room-2.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 740,
      sizeBytes: 88444,
      altText: 'Deluxe Double Room opening onto a misty sunrise mountain balcony',
    },
    {
      id: MEDIA.roomSuperior,
      originalFilename: 'room-superior.jpg',
      storagePath: '/images/seed/room-3.webp',
      mediumPath: '/images/seed/room-3.webp',
      thumbPath: '/images/seed/room-3.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 60594,
      altText: 'Superior Double Room bathed in morning light with crisp linens and teak accents',
    },
    {
      id: MEDIA.roomFamily,
      originalFilename: 'room-family.jpg',
      storagePath: '/images/seed/room-4.webp',
      mediumPath: '/images/seed/room-4.webp',
      thumbPath: '/images/seed/room-4.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 740,
      sizeBytes: 91396,
      altText: 'Standard Family Room with multiple beds, lounge sofa, and forest-edge terrace',
    },
    {
      id: MEDIA.roomTwinBrown,
      originalFilename: 'room-twin.jpg',
      storagePath: '/images/seed/room-5.webp',
      mediumPath: '/images/seed/room-5.webp',
      thumbPath: '/images/seed/room-5.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 740,
      sizeBytes: 93526,
      altText: 'Twin Brown Room with Sri Lankan teak beds and misty hill views',
    },
    {
      id: MEDIA.roomTwinNonView,
      originalFilename: 'room-twin-interior.jpg',
      storagePath: '/images/seed/room-6.webp',
      mediumPath: '/images/seed/room-6.webp',
      thumbPath: '/images/seed/room-6.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 67588,
      altText: 'Twin Non-View Room featuring warm teak twin beds and serene interior calm',
    },
    {
      id: MEDIA.valleySunrise,
      originalFilename: 'gallery-1.jpg',
      storagePath: '/images/seed/hanthana-valley-sunrise.webp',
      mediumPath: '/images/seed/hanthana-valley-sunrise.webp',
      thumbPath: '/images/seed/hanthana-valley-sunrise.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 136088,
      altText: 'Golden sunrise sunburst piercing morning mist across the Hanthana tea valley',
    },
    {
      id: MEDIA.kandyDancer,
      originalFilename: 'gallery-2.jpg',
      storagePath: '/images/seed/kandy-dancer.webp',
      mediumPath: '/images/seed/kandy-dancer.webp',
      thumbPath: '/images/seed/kandy-dancer.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 104022,
      altText: 'Traditional Kandyan Ves dancer in ceremonial silver and gold regalia',
    },
    {
      id: MEDIA.kandyTusker,
      originalFilename: 'gallery-3.jpg',
      storagePath: '/images/seed/kandy-tusker.webp',
      mediumPath: '/images/seed/kandy-tusker.webp',
      thumbPath: '/images/seed/kandy-tusker.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 178822,
      altText: 'Majestic Sri Lankan ceremonial tusker amidst misty highland greenery',
    },
    {
      id: MEDIA.kandyTemple,
      originalFilename: 'gallery-4.jpg',
      storagePath: '/images/seed/kandy-temple.webp',
      mediumPath: '/images/seed/kandy-temple.webp',
      thumbPath: '/images/seed/kandy-temple.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 84528,
      altText: 'Illuminated Sri Dalada Maligawa (Temple of the Sacred Tooth Relic) reflected in Kandy Lake',
    },
    {
      id: MEDIA.teaHarvest,
      originalFilename: 'gallery-5.jpg',
      storagePath: '/images/seed/hanthana-tea-harvest.webp',
      mediumPath: '/images/seed/hanthana-tea-harvest.webp',
      thumbPath: '/images/seed/hanthana-tea-harvest.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 768,
      sizeBytes: 165156,
      altText: 'Ceylon tea pluckers harvesting fresh leaves along misty Hanthana slopes',
    },
    {
      id: MEDIA.terraceDining,
      originalFilename: 'gallery-6.jpg',
      storagePath: '/images/seed/dining-table.webp',
      mediumPath: '/images/seed/dining-table.webp',
      thumbPath: '/images/seed/dining-table.webp',
      mimeType: 'image/webp',
      width: 1024,
      height: 720,
      sizeBytes: 65640,
      altText: 'Candlelit terrace dining table with Sri Lankan cuisine overlooking misty Hanthana hills',
    },
  ];

  const galleryItems: SeedGalleryItem[] = [
    {
      id: seedUuid(5, 1),
      mediaAssetId: MEDIA.heroHanthana,
      category: 'PROPERTY',
      caption: 'Morning Light Across the Hanthana Tea Hills',
      sortOrder: 1,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 2),
      mediaAssetId: MEDIA.roomGrand,
      category: 'ROOMS',
      caption: 'Grand Deluxe Family Suite & Mountain Soaking Bath',
      sortOrder: 2,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 3),
      mediaAssetId: MEDIA.roomDeluxe,
      category: 'ROOMS',
      caption: 'Deluxe Double Room Sunrise Balcony',
      sortOrder: 3,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 4),
      mediaAssetId: MEDIA.terraceDining,
      category: 'DINING',
      caption: 'Candlelit Private Terrace Dining Overlooking Hanthana',
      sortOrder: 4,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 5),
      mediaAssetId: MEDIA.hospitality,
      category: 'PROPERTY',
      caption: 'Colonial Lounge & Warm Kandyan Welcome',
      sortOrder: 5,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 6),
      mediaAssetId: MEDIA.roomFamily,
      category: 'ROOMS',
      caption: 'Standard Family Room Forest-Edge Sanctuary',
      sortOrder: 6,
      isFeatured: false,
      isPublished: true,
    },
    {
      id: seedUuid(5, 7),
      mediaAssetId: MEDIA.roomTwinBrown,
      category: 'ROOMS',
      caption: 'Twin Brown Room Handcrafted Teak Interiors',
      sortOrder: 7,
      isFeatured: false,
      isPublished: true,
    },
    {
      id: seedUuid(5, 8),
      mediaAssetId: MEDIA.teaHarvest,
      category: 'DINING',
      caption: 'Single-Estate Ceylon Tea Harvest in Hanthana',
      sortOrder: 8,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 9),
      mediaAssetId: MEDIA.aboutHero,
      category: 'PROPERTY',
      caption: 'Above the Sea of Clouds at 2,500 ft',
      sortOrder: 9,
      isFeatured: false,
      isPublished: true,
    },
    {
      id: seedUuid(5, 10),
      mediaAssetId: MEDIA.valleySunrise,
      category: 'SURROUNDINGS',
      caption: 'Sunburst Through the Dunumadalawa Valley Mist',
      sortOrder: 10,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 11),
      mediaAssetId: MEDIA.kandyTemple,
      category: 'SURROUNDINGS',
      caption: 'Sri Dalada Maligawa & Kandy Lake at Twilight (15 min)',
      sortOrder: 11,
      isFeatured: true,
      isPublished: true,
    },
    {
      id: seedUuid(5, 12),
      mediaAssetId: MEDIA.kandyDancer,
      category: 'SURROUNDINGS',
      caption: 'Living Kandyan Cultural Dance Heritage',
      sortOrder: 12,
      isFeatured: false,
      isPublished: true,
    },
    {
      id: seedUuid(5, 13),
      mediaAssetId: MEDIA.kandyTusker,
      category: 'SURROUNDINGS',
      caption: 'Ceremonial Highland Heritage of Kandy',
      sortOrder: 13,
      isFeatured: false,
      isPublished: true,
    },
  ];

  const siteSetting: SeedSiteSetting = {
    id: 'default',
    propertyName: 'The Grand Hanthana',
    tagline: 'Above the mist, tea hills and Kandy below',
    address: 'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka',
    elevationLabel: '2,500 FT',
    establishedYear: 2024,
    phoneLandline: '+94 81 450 5385',
    phoneMobile: '+94 71 023 2344',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    googleMapsEmbedUrl:
      'https://www.google.com/maps?q=7.2804565,80.6276856&z=15&output=embed',
    latitude: 7.2804565,
    longitude: 80.6276856,
    socialLinksJson: {
      facebook: 'https://www.facebook.com/thegrandhanthana',
      instagram: 'https://www.instagram.com/thegrandhanthana',
      tiktok: '',
      tripadvisor: '',
      bookingComPropertyUrl:
        'https://www.booking.com/hotel/lk/the-grand-hanthana.html',
      airbnbUrl: '',
      expediaUrl: '',
    },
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
    usdToLkrRate: 320,
    residentServiceChargePct: 10,
    internationalServiceChargePct: 0,
    freeChildMaxAge: 5,
    childMealDiscountMaxAge: 12,
    childMealDiscountPct: 50,
    extraChildBedRateUsd: 15,
    extraChildBedRateLkr: 4500,
    whatsappConfirmTemplate:
      'Ayubowan {{guestName}}! Your reservation ({{bookingRef}}) at The Grand Hanthana for {{checkInDate}} to {{checkOutDate}} is CONFIRMED. Total payable at property: {{totalFormatted}}. We look forward to welcoming you at 2,500 ft in Hanthana, Kandy.',
    whatsappDeclineTemplate:
      'Ayubowan {{guestName}}, thank you for your booking request ({{bookingRef}}) at The Grand Hanthana for {{checkInDate}} to {{checkOutDate}}. Unfortunately we are unable to confirm these exact dates. Reply here and our reservations team will gladly suggest alternative rooms or dates.',
    whatsappGuestInquiryTemplate:
      'Ayubowan The Grand Hanthana team! I submitted booking request {{bookingRef}} for {{checkInDate}} to {{checkOutDate}} ({{nights}} nights) and would like to share my arrival details.',
    emailBookingReceivedSubject:
      'Booking Request Received — {{bookingRef}} | The Grand Hanthana',
    emailBookingReceivedBody: [
      'Ayubowan {{guestName}},',
      '',
      'Thank you for placing a provisional reservation request with The Grand Hanthana.',
      '',
      'Booking Reference: {{bookingRef}}',
      'Check-in: {{checkInDate}}',
      'Check-out: {{checkOutDate}} ({{nights}} nights)',
      'Rooms: {{roomsSummary}}',
      'Meal Plan: {{mealPlanName}}',
      'Estimated Total: {{totalFormatted}} ($0 due today)',
      '',
      'Your selected room unit is provisionally held until {{holdExpiresAt}}. You can check live confirmation status anytime at: {{statusUrl}}',
      '',
      'Warm regards,',
      'The Grand Hanthana',
      'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka',
    ].join('\n'),
    emailBookingApprovedSubject:
      'Reservation Confirmed — {{bookingRef}} | The Grand Hanthana',
    emailBookingApprovedBody: [
      'Ayubowan {{guestName}},',
      '',
      'We are delighted to confirm your upcoming stay at The Grand Hanthana.',
      '',
      'Booking Reference: {{bookingRef}}',
      'Check-in: {{checkInDate}} from {{checkInTime}}',
      'Check-out: {{checkOutDate}} until {{checkOutTime}}',
      'Rooms: {{roomsSummary}}',
      'Meal Plan: {{mealPlanName}}',
      'Total Payable at Property: {{totalFormatted}}',
      '',
      'View your reservation summary anytime: {{statusUrl}}',
      '',
      'Warm regards,',
      'The Grand Hanthana Reservations Team',
      '+94 71 023 2344 | info@grandhanthana.com',
    ].join('\n'),
    emailBookingDeclinedSubject:
      'Update on Your Booking Request — {{bookingRef}} | The Grand Hanthana',
    emailBookingDeclinedBody: [
      'Ayubowan {{guestName}},',
      '',
      'Thank you for your interest in staying at The Grand Hanthana (Reference {{bookingRef}}, {{checkInDate}} to {{checkOutDate}}).',
      '',
      'Unfortunately we are unable to confirm this request for the selected dates. {{declineReason}}',
      '',
      'Please reach us on WhatsApp (+94 71 023 2344) or reply to info@grandhanthana.com and we will be glad to recommend available suites or dates.',
      '',
      'Warm regards,',
      'The Grand Hanthana',
    ].join('\n'),
    themeTokensJson: { ...DEFAULT_THEME_TOKENS },
    defaultMetaTitle:
      'The Grand Hanthana | Luxury Boutique Hilltop Hotel in Kandy, Sri Lanka',
    defaultMetaDescription:
      'Perched at 2,500 ft in the misty Hanthana hills overlooking Kandy, The Grand Hanthana offers serene rooms, Ceylon hospitality, and direct reservations with zero booking fees.',
    defaultOgImageId: MEDIA.heroHanthana,
    ga4MeasurementId: null,
    gscVerificationToken: null,
  };

  const mealPlans: SeedMealPlan[] = [
    {
      code: 'RO',
      name: 'Room Only',
      description:
        'Accommodation only with complimentary Ceylon welcome tea on arrival.',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: 0,
      pricePerAdultPerNightLkr: 0,
      childDiscountPct: 50,
      isActive: true,
      sortOrder: 1,
    },
    {
      code: 'BB',
      name: 'Bed & Breakfast',
      description:
        'Freshly prepared Sri Lankan and continental breakfast served overlooking the Hanthana canopy.',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: 10,
      pricePerAdultPerNightLkr: 2500,
      childDiscountPct: 50,
      isActive: true,
      sortOrder: 2,
    },
    {
      code: 'HB',
      name: 'Half Board',
      description:
        'Daily breakfast plus a multi-course evening dinner featuring highland produce and estate spices.',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: 22,
      pricePerAdultPerNightLkr: 5500,
      childDiscountPct: 50,
      isActive: true,
      sortOrder: 3,
    },
    {
      code: 'FB',
      name: 'Full Board',
      description:
        'Complete dining experience including breakfast, curated highland lunch, and candlelit dinner.',
      applicableTier: 'BOTH',
      pricePerAdultPerNightUsd: 35,
      pricePerAdultPerNightLkr: 8500,
      childDiscountPct: 50,
      isActive: true,
      sortOrder: 4,
    },
  ];

  const propertyBookingUrl =
    'https://www.booking.com/hotel/lk/the-grand-hanthana.html';

  const roomCategories: SeedRoomCategory[] = [
    {
      slug: 'grand-deluxe-family-suite',
      name: 'Grand Deluxe Family Suite',
      badgeLabel: 'SUITE',
      shortDescription:
        'Expansive 55 sqm hilltop suite with a private panoramic balcony, king bed, and lounging daybed overlooking the Hanthana mist.',
      fullDescription:
        'Designed for families and unhurried retreats, the Grand Deluxe Family Suite pairs warm timber accents with floor-to-ceiling vistas across the Hanthana ridge. Enjoy generous living space, a king-size bed paired with an indulgent daybed, rain shower amenities, and quiet morning tea on your private terrace.',
      sizeSqm: 55,
      bedConfig: '1 King Bed + 1 Daybed',
      viewLabel: 'Panoramic Hanthana Ridge & Tea Valley View',
      amenitiesJson: [
        { iconKey: 'bed', label: 'King Bed & Daybed' },
        { iconKey: 'mountain', label: 'Private Ridge Balcony' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Ceylon Tea & Coffee Bar' },
        { iconKey: 'wind', label: 'Climate Control & Ceiling Fan' },
        { iconKey: 'bath', label: 'Hot Water Rain Shower' },
      ],
      includedPerksJson: [
        'Ceylon Welcome Drink',
        'High-Speed Wi-Fi',
        'Private Parking',
        'Daily Housekeeping',
      ],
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
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomGrand,
      galleryImageIds: [
        MEDIA.terraceDining,
        MEDIA.heroHanthana,
        MEDIA.hospitality,
        MEDIA.aboutHero,
      ],
      sortOrder: 1,
      isPublished: true,
      metaTitle: 'Grand Deluxe Family Suite | The Grand Hanthana Kandy',
      metaDescription:
        'Book our 55 sqm Grand Deluxe Family Suite in Hanthana, Kandy with panoramic mountain views and direct seasonal rates.',
      units: [
        {
          unitCode: 'GDFS-101',
          displayName: 'Grand Deluxe Family Suite #1',
          floorLabel: 'Upper Ridge Wing',
          notes: 'Corner suite with widest mist-valley panorama.',
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
    {
      slug: 'deluxe-double-room',
      name: 'Deluxe Double Room',
      badgeLabel: 'ROOM',
      shortDescription:
        'Airy 35 sqm sanctuary featuring a queen bed, handcrafted teak furnishings, and tranquil views into the tea canopy.',
      fullDescription:
        'Framed by swaying forest canopy and drifting mountain cloud, the Deluxe Double Room blends contemporary calm with Kandyan craftsmanship. Wake to birdsong from nearby Dunumadalawa reserve, enjoy freshly brewed estate tea on your veranda, and unwind in serene comfort.',
      sizeSqm: 35,
      bedConfig: '1 Queen Bed',
      viewLabel: 'Misty Tea Canopy & Valley View',
      amenitiesJson: [
        { iconKey: 'bed', label: 'Plush Queen Bed' },
        { iconKey: 'trees', label: 'Canopy Terrace' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Tea & Espresso Kettle' },
        { iconKey: 'wind', label: 'Air Conditioning' },
        { iconKey: 'bath', label: 'En-Suite Rain Shower' },
      ],
      includedPerksJson: [
        'Ceylon Welcome Drink',
        'High-Speed Wi-Fi',
        'Private Parking',
      ],
      intlBaseRateUsd: 75,
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: 20,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 22000,
      localBaseGuests: 2,
      localMaxGuests: 3,
      localExtraGuestRateLkr: 3500,
      localDefaultMealPlanCode: 'RO',
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomDeluxe,
      galleryImageIds: [
        MEDIA.valleySunrise,
        MEDIA.terraceDining,
        MEDIA.teaHarvest,
        MEDIA.hospitality,
      ],
      sortOrder: 2,
      isPublished: true,
      metaTitle: 'Deluxe Double Room | The Grand Hanthana Kandy',
      metaDescription:
        'Reserve our 35 sqm Deluxe Double Room overlooking Hanthana tea hills with direct LKR and USD rates.',
      units: [
        {
          unitCode: 'DLX-101',
          displayName: 'Deluxe Double #1',
          floorLabel: 'First Floor',
          notes: null,
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
    {
      slug: 'superior-double-room',
      name: 'Superior Double Room',
      badgeLabel: 'ROOM',
      shortDescription:
        'Intimate 26 sqm hideaway crafted for solo travellers and couples seeking calm comfort above Kandy.',
      fullDescription:
        'Thoughtfully proportioned for two guests, the Superior Double Room offers crisp linen bedding, natural stone accents, and direct access to our sunlit garden courtyard. An effortless sanctuary after a day exploring the Sacred Tooth Relic or hiking Hanthana peaks.',
      sizeSqm: 26,
      bedConfig: '1 Double Bed',
      viewLabel: 'Garden & Courtyard View',
      amenitiesJson: [
        { iconKey: 'bed', label: 'Comfortable Double Bed' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Ceylon Tea Tray' },
        { iconKey: 'wind', label: 'Air Conditioning' },
        { iconKey: 'bath', label: 'Hot Water Shower' },
      ],
      includedPerksJson: ['Ceylon Welcome Drink', 'High-Speed Wi-Fi'],
      intlBaseRateUsd: 60,
      intlBaseGuests: 2,
      intlMaxGuests: 2,
      intlExtraGuestRateUsd: 15,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 17000,
      localBaseGuests: 2,
      localMaxGuests: 2,
      localExtraGuestRateLkr: 3000,
      localDefaultMealPlanCode: 'RO',
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomSuperior,
      galleryImageIds: [
        MEDIA.hospitality,
        MEDIA.teaHarvest,
        MEDIA.valleySunrise,
        MEDIA.terraceDining,
      ],
      sortOrder: 3,
      isPublished: true,
      metaTitle: 'Superior Double Room | The Grand Hanthana Kandy',
      metaDescription:
        'Cozy 26 sqm Superior Double Room in Hanthana hills, Kandy with direct reservation hold and flexible meal plans.',
      units: [
        {
          unitCode: 'SUP-101',
          displayName: 'Superior Double #1',
          floorLabel: 'Ground Floor',
          notes: null,
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
    {
      slug: 'standard-family-room',
      name: 'Standard Family Room',
      badgeLabel: 'SUITE',
      shortDescription:
        'Welcoming 40 sqm multi-bed room designed for families or small groups travelling together in the cool Kandy highlands.',
      fullDescription:
        'Offering generous space for up to four guests, the Standard Family Room combines a queen bed with twin beds, thoughtful wardrobe storage, and serene forest-edge vistas—making family holidays in Kandy effortless and restful.',
      sizeSqm: 40,
      bedConfig: '1 Queen Bed + 2 Twin Beds',
      viewLabel: 'Hanthana Forest Edge View',
      amenitiesJson: [
        { iconKey: 'bed', label: 'Multi-Bed Family Layout' },
        { iconKey: 'trees', label: 'Forest Edge Outlook' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Tea & Coffee Station' },
        { iconKey: 'wind', label: 'Climate Control' },
        { iconKey: 'bath', label: 'Spacious En-Suite Bath' },
      ],
      includedPerksJson: [
        'Ceylon Welcome Drink',
        'High-Speed Wi-Fi',
        'Private Parking',
      ],
      intlBaseRateUsd: 85,
      intlBaseGuests: 3,
      intlMaxGuests: 4,
      intlExtraGuestRateUsd: 20,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 25000,
      localBaseGuests: 3,
      localMaxGuests: 4,
      localExtraGuestRateLkr: 4000,
      localDefaultMealPlanCode: 'RO',
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomFamily,
      galleryImageIds: [
        MEDIA.heroHanthana,
        MEDIA.terraceDining,
        MEDIA.hospitality,
        MEDIA.kandyTemple,
      ],
      sortOrder: 4,
      isPublished: true,
      metaTitle: 'Standard Family Room | The Grand Hanthana Kandy',
      metaDescription:
        'Spacious 40 sqm Standard Family Room in Hanthana, Kandy accommodating up to 4 guests with child-friendly rates.',
      units: [
        {
          unitCode: 'FAM-101',
          displayName: 'Standard Family Room #1',
          floorLabel: 'First Floor',
          notes: null,
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
    {
      slug: 'twin-brown-room',
      name: 'Twin Brown Room',
      badgeLabel: 'ROOM',
      shortDescription:
        'Warm earth-toned 32 sqm twin room featuring two generous single beds, timber detailing, and hill vistas.',
      fullDescription:
        'Styled in burnished earth tones and Sri Lankan teak, the Twin Brown Room invites friends, trekking companions, and colleagues to rest comfortably at 2,500 ft. Step onto the balcony for cool mountain breezes every evening.',
      sizeSqm: 32,
      bedConfig: '2 Twin Beds',
      viewLabel: 'Timber Balcony & Hill View',
      amenitiesJson: [
        { iconKey: 'bed', label: 'Twin Single Beds' },
        { iconKey: 'mountain', label: 'Hilltop Balcony' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Ceylon Tea Bar' },
        { iconKey: 'wind', label: 'Air Conditioning' },
        { iconKey: 'bath', label: 'Hot Water Shower' },
      ],
      includedPerksJson: ['Ceylon Welcome Drink', 'High-Speed Wi-Fi'],
      intlBaseRateUsd: 70,
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: 18,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 20000,
      localBaseGuests: 2,
      localMaxGuests: 3,
      localExtraGuestRateLkr: 3000,
      localDefaultMealPlanCode: 'RO',
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomTwinBrown,
      galleryImageIds: [
        MEDIA.valleySunrise,
        MEDIA.teaHarvest,
        MEDIA.terraceDining,
        MEDIA.aboutHero,
      ],
      sortOrder: 5,
      isPublished: true,
      metaTitle: 'Twin Brown Room | The Grand Hanthana Kandy',
      metaDescription:
        'Warm 32 sqm Twin Brown Room with hill balcony views at The Grand Hanthana, Kandy.',
      units: [
        {
          unitCode: 'TWB-101',
          displayName: 'Twin Brown Room #1',
          floorLabel: 'First Floor',
          notes: null,
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
    {
      slug: 'twin-non-view-room',
      name: 'Twin Non-View Room',
      badgeLabel: 'ROOM',
      shortDescription:
        'Quiet 28 sqm interior-facing twin room offering peaceful sleep and full access to all hilltop lounges and terraces.',
      fullDescription:
        'Ideal for active hikers and budget-minded travellers who spend their days on the trails and appreciate a hushed, cool retreat at night. Enjoy twin beds, high-speed Wi-Fi, crisp linens, and all shared terrace lounges at an accessible rate.',
      sizeSqm: 28,
      bedConfig: '2 Twin Beds',
      viewLabel: 'Quiet Courtyard Interior',
      amenitiesJson: [
        { iconKey: 'bed', label: 'Twin Single Beds' },
        { iconKey: 'wifi', label: 'High-Speed Wi-Fi' },
        { iconKey: 'coffee', label: 'Ceylon Tea Kettle' },
        { iconKey: 'wind', label: 'Air Conditioning' },
        { iconKey: 'bath', label: 'Hot Water Shower' },
      ],
      includedPerksJson: ['Ceylon Welcome Drink', 'High-Speed Wi-Fi'],
      intlBaseRateUsd: 65,
      intlBaseGuests: 2,
      intlMaxGuests: 2,
      intlExtraGuestRateUsd: 15,
      intlDefaultMealPlanCode: 'BB',
      localBaseRateLkr: 18000,
      localBaseGuests: 2,
      localMaxGuests: 2,
      localExtraGuestRateLkr: 2500,
      localDefaultMealPlanCode: 'RO',
      bookingComUrl: propertyBookingUrl,
      otaToggleEnabled: true,
      featuredImageId: MEDIA.roomTwinNonView,
      galleryImageIds: [
        MEDIA.hospitality,
        MEDIA.terraceDining,
        MEDIA.heroHanthana,
        MEDIA.teaHarvest,
      ],
      sortOrder: 6,
      isPublished: true,
      metaTitle: 'Twin Non-View Room | The Grand Hanthana Kandy',
      metaDescription:
        'Quiet 28 sqm Twin Non-View Room with full property amenities at The Grand Hanthana, Kandy.',
      units: [
        {
          unitCode: 'TWN-101',
          displayName: 'Twin Non-View Room #1',
          floorLabel: 'Ground Floor',
          notes: null,
          isActive: true,
          directBookingPaused: false,
          exportChannelLabel: 'Default',
          exportToken: makeExportToken(),
        },
      ],
    },
  ];

  const extraServices: SeedExtraService[] = [
    {
      slug: 'bia-airport-transfer',
      name: 'BIA Airport Transfer',
      category: 'TRANSPORT',
      description:
        'Private air-conditioned highway transfer between Bandaranaike International Airport (CMB) and The Grand Hanthana (~3–3.5 hours scenic drive). Select return option for round-trip pickup & drop-off.',
      pricingMode: 'PER_STAY',
      priceUsd: 95,
      priceLkr: 28000,
      applyServiceCharge: false,
      requiresNotes: true,
      supportsReturnOption: true,
      imageId: MEDIA.aboutHero,
      isActive: true,
      sortOrder: 1,
    },
    {
      slug: 'kandy-railway-station-pickup',
      name: 'Kandy Railway Station Pickup',
      category: 'TRANSPORT',
      description:
        'Dedicated private vehicle pickup from Kandy Railway Station or Kandy town straight up Dunumadalawa Road to our hilltop entrance.',
      pricingMode: 'PER_STAY',
      priceUsd: 12,
      priceLkr: 3500,
      applyServiceCharge: false,
      requiresNotes: true,
      supportsReturnOption: true,
      imageId: MEDIA.kandyTemple,
      isActive: true,
      sortOrder: 2,
    },
    {
      slug: 'guided-hanthana-peak-hike',
      name: 'Guided Hanthana Peak Hike',
      category: 'ACTIVITY',
      description:
        'Early-morning guided ridge hike through misty tea estates and montane grassland with packed refreshments and panoramic views across the Knuckles and Central Highlands.',
      pricingMode: 'PER_GUEST',
      priceUsd: 20,
      priceLkr: 5000,
      applyServiceCharge: false,
      requiresNotes: false,
      supportsReturnOption: false,
      imageId: MEDIA.valleySunrise,
      isActive: true,
      sortOrder: 3,
    },
    {
      slug: 'extra-bed',
      name: 'Extra Bed',
      category: 'ROOM_EXTRA',
      description:
        'Comfortable rollaway bed with full cotton linens and pillows placed inside eligible rooms or suites.',
      pricingMode: 'PER_NIGHT',
      priceUsd: 15,
      priceLkr: 4500,
      applyServiceCharge: false,
      requiresNotes: false,
      supportsReturnOption: false,
      imageId: MEDIA.roomDeluxe,
      isActive: true,
      sortOrder: 4,
    },
    {
      slug: 'private-terrace-dinner-setup',
      name: 'Private Candlelit Terrace Dinner Setup',
      category: 'ACTIVITY',
      description:
        'Bespoke candlelit highland table reserved exclusively on our panoramic veranda with floral touches and dedicated evening service overlooking the Kandy hills.',
      pricingMode: 'PER_STAY',
      priceUsd: 45,
      priceLkr: 12000,
      applyServiceCharge: false,
      requiresNotes: true,
      supportsReturnOption: false,
      imageId: MEDIA.terraceDining,
      isActive: true,
      sortOrder: 5,
    },
    {
      slug: 'ceylon-tea-tasting-session',
      name: 'Single-Estate Ceylon Tea Tasting',
      category: 'ACTIVITY',
      description:
        'Guided afternoon tasting of rare Kandy and Nuwara Eliya single-estate teas—white silver tips, orthodox BOPF, and spiced highland brews—paired with warm scones.',
      pricingMode: 'PER_GUEST',
      priceUsd: 12,
      priceLkr: 3500,
      applyServiceCharge: false,
      requiresNotes: false,
      supportsReturnOption: false,
      imageId: MEDIA.teaHarvest,
      isActive: true,
      sortOrder: 6,
    },
    {
      slug: 'sacred-kandy-half-day-tour',
      name: 'Chauffeured Sacred Kandy & Peradeniya Tour',
      category: 'TRANSPORT',
      description:
        'Half-day private car and local chauffeur covering the Temple of the Sacred Tooth Relic, Royal Botanical Gardens Peradeniya, and Kandy Lake viewpoint at your pace.',
      pricingMode: 'PER_STAY',
      priceUsd: 38,
      priceLkr: 10500,
      applyServiceCharge: false,
      requiresNotes: true,
      supportsReturnOption: false,
      imageId: MEDIA.kandyTemple,
      isActive: true,
      sortOrder: 7,
    },
    {
      slug: 'floral-celebration-turndown',
      name: 'Honeymoon & Celebration Floral Turndown',
      category: 'ROOM_EXTRA',
      description:
        'Fresh highland orchid bed dressing, warm candlelight, and a complimentary celebration cake prepared in your room ahead of arrival or evening return.',
      pricingMode: 'PER_STAY',
      priceUsd: 25,
      priceLkr: 7500,
      applyServiceCharge: false,
      requiresNotes: true,
      supportsReturnOption: false,
      imageId: MEDIA.roomGrand,
      isActive: true,
      sortOrder: 8,
    },
  ];

  const experiences: SeedExperience[] = [
    {
      slug: 'mist-terrace-dining',
      title: 'Mist Terrace & Ceylon Table',
      subtitle: 'Elevated regional cuisine & wood-fired mountain breakfasts',
      category: 'FACILITY',
      summary:
        'Savour Kandyan heirloom rice, estate greens, and freshly brewed single-origin tea overlooking the morning mist.',
      descriptionMarkdown: [
        'Our open-air dining terrace looks directly across the emerald Hanthana canopy.',
        '',
        '### Highlights',
        '- Authentic Sri Lankan curries slow-cooked in clay pots alongside classic continental favourites.',
        '- Locally sourced mountain honey, Kithul treacle, and freshly harvested highland fruits.',
        '- Custom private dinner settings available for anniversaries and family celebrations.',
      ].join('\n'),
      durationLabel: 'Daily 07:00 – 22:00',
      priceNote: 'Included with BB / HB / FB plans or à la carte',
      heroImageId: MEDIA.terraceDining,
      galleryImageIds: [MEDIA.teaHarvest, MEDIA.hospitality],
      sortOrder: 1,
      isPublished: true,
      metaTitle: 'Mist Terrace & Ceylon Table | The Grand Hanthana',
      metaDescription:
        'Experience authentic Sri Lankan highland dining above Kandy at The Grand Hanthana.',
    },
    {
      slug: 'ceylon-tea-lounge',
      title: 'Single-Estate Tea Lounge',
      subtitle: 'Curated Kandy & Nuwara Eliya leaf tastings at 2,500 ft',
      category: 'FACILITY',
      summary:
        'A serene timber lounge serving artisanal Ceylon single-estate pours, dusk refreshments, and quiet reading corners.',
      descriptionMarkdown: [
        'Celebrate Kandy’s rich tea heritage right beside the historic Hanthana slopes.',
        '',
        '### Highlights',
        '- Guided afternoon tastings featuring white silver tips, orthodox BOPF, and spiced mountain chai.',
        '- Floor-to-ceiling views across Dunumadalawa forest canopy.',
      ].join('\n'),
      durationLabel: 'Daily 10:00 – 20:00',
      priceNote: 'Complimentary welcome pour · Tastings on request',
      heroImageId: MEDIA.teaHarvest,
      galleryImageIds: [MEDIA.hospitality, MEDIA.heroHanthana],
      sortOrder: 2,
      isPublished: true,
      metaTitle: 'Single-Estate Ceylon Tea Lounge | The Grand Hanthana',
      metaDescription:
        'Sip freshly brewed single-estate Ceylon tea in our quiet hilltop lounge in Hanthana, Kandy.',
    },
    {
      slug: 'hanthana-sunrise-ridge-trek',
      title: 'Hanthana Sunrise Ridge Trek',
      subtitle: 'Guided trail ascent to the seven-peak Hanthana crest',
      category: 'EXPERIENCE',
      summary:
        'Step out from our gate at dawn onto winding tea-estate trails leading to panoramic 360° viewpoints above Kandy.',
      descriptionMarkdown: [
        'Depart at first light with our seasoned local trail guide before the valley mist clears.',
        '',
        '### What to Expect',
        '- Moderate 3–4 hour loop tailored to your pace.',
        '- Views extending toward Bible Rock, Ambuluwawa, and the Knuckles Mountain Range.',
        '- Bottled spring water and trail snacks included.',
      ].join('\n'),
      durationLabel: '3–4 Hours (05:45 Departure)',
      priceNote: 'USD 20 / LKR 5,000 per guest',
      heroImageId: MEDIA.valleySunrise,
      galleryImageIds: [MEDIA.heroHanthana, MEDIA.aboutHero],
      sortOrder: 3,
      isPublished: true,
      metaTitle: 'Hanthana Sunrise Ridge Trek | The Grand Hanthana',
      metaDescription:
        'Join a guided sunrise hike from The Grand Hanthana straight onto the scenic Hanthana Mountain Range trails.',
    },
    {
      slug: 'dunumadalawa-forest-walk',
      title: 'Dunumadalawa Cloud Forest Walk',
      subtitle: 'Morning birdwatching & botanical trail 500 m from our doors',
      category: 'EXPERIENCE',
      summary:
        'Explore Kandy’s tranquil watershed sanctuary just 0.5 km away—home to endemic birds, giant ferns, and serene streams.',
      descriptionMarkdown: [
        'Only steps from The Grand Hanthana lies the Dunumadalawa Forest Reserve (Wace Park), one of Kandy’s best-kept natural sanctuaries.',
        '',
        '### Highlights',
        '- Spot endemic Layard’s parakeets, hanging parrots, and Kandyan butterflies.',
        '- Calm shaded paths ideal for families and gentle morning walks.',
      ].join('\n'),
      durationLabel: '2 Hours (Morning)',
      priceNote: 'Entry permit arranged on request',
      heroImageId: MEDIA.aboutHero,
      galleryImageIds: [MEDIA.valleySunrise, MEDIA.teaHarvest],
      sortOrder: 4,
      isPublished: true,
      metaTitle: 'Dunumadalawa Forest Walk | The Grand Hanthana',
      metaDescription:
        'Walk into Dunumadalawa Forest Reserve just 0.5 km from The Grand Hanthana in Kandy.',
    },
    {
      slug: 'kandy-cultural-heritage-circuit',
      title: 'Sacred Kandy & Botanical Gardens',
      subtitle: 'Chauffeured half-day cultural heritage tour',
      category: 'EXPERIENCE',
      summary:
        'Visit Sri Dalada Maligawa (Temple of the Tooth), Kandy Lake, Ceylon Tea Museum, and Peradeniya Royal Botanical Gardens effortlessly.',
      descriptionMarkdown: [
        'Let our private driver handle Kandy’s hilltop bends while you explore centuries of living Kandyan heritage.',
        '',
        '### Itinerary Stops',
        '- Ceylon Tea Museum at Hantana (2.0 km)',
        '- Sri Dalada Maligawa & Kandy Lake (4.3 km)',
        '- Royal Botanical Gardens, Peradeniya (9.1 km)',
      ].join('\n'),
      durationLabel: 'Half Day (4–5 Hours)',
      priceNote: 'Custom vehicle rates via Concierge',
      heroImageId: MEDIA.kandyTemple,
      galleryImageIds: [MEDIA.kandyDancer, MEDIA.kandyTusker],
      sortOrder: 5,
      isPublished: true,
      metaTitle: 'Sacred Kandy & Botanical Gardens Tour | The Grand Hanthana',
      metaDescription:
        'Explore Temple of the Tooth, Ceylon Tea Museum, and Peradeniya Gardens from The Grand Hanthana.',
    },
  ];

  const attractions: SeedAttraction[] = [
    {
      id: seedUuid(1, 1),
      name: 'Dunumadalawa Forest',
      distanceKm: 0.5,
      driveTimeLabel: '2 min drive / 7 min walk',
      description:
        'Lush protected cloud-forest watershed reserve bordering the property, prized for quiet trails and endemic birdlife.',
      imageId: MEDIA.aboutHero,
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: seedUuid(1, 2),
      name: 'Ceylon Tea Museum',
      distanceKm: 2.0,
      driveTimeLabel: '7 min drive',
      description:
        'Housed in the historic 1925 Hantana Tea Factory with vintage machinery, heritage stories, and tasting rooms.',
      imageId: MEDIA.teaHarvest,
      sortOrder: 2,
      isPublished: true,
    },
    {
      id: seedUuid(1, 3),
      name: 'Hanthana Birds Park',
      distanceKm: 2.3,
      driveTimeLabel: '8 min drive',
      description:
        'Hillside aviary and nature sanctuary set amidst lush Hanthana foliage.',
      imageId: MEDIA.valleySunrise,
      sortOrder: 3,
      isPublished: true,
    },
    {
      id: seedUuid(1, 4),
      name: 'Sadagiri Maha Seya',
      distanceKm: 4.1,
      driveTimeLabel: '14 min drive',
      description:
        'Serene hilltop stupa commanding sweeping vistas across Kandy valley and surrounding ranges.',
      imageId: MEDIA.heroHanthana,
      sortOrder: 4,
      isPublished: true,
    },
    {
      id: seedUuid(1, 5),
      name: 'Sri Dalada Maligawa',
      distanceKm: 4.3,
      driveTimeLabel: '15 min drive',
      description:
        'The UNESCO-listed Temple of the Sacred Tooth Relic, spiritual heart of Sri Lanka’s last royal kingdom.',
      imageId: MEDIA.kandyTemple,
      sortOrder: 5,
      isPublished: true,
    },
    {
      id: seedUuid(1, 6),
      name: 'Kandy Lake',
      distanceKm: 4.3,
      driveTimeLabel: '15 min drive',
      description:
        'Historic 1807 ornamental lake bordered by colonial facades, shaded promenades, and temple walls.',
      imageId: MEDIA.kandyDancer,
      sortOrder: 6,
      isPublished: true,
    },
    {
      id: seedUuid(1, 7),
      name: 'Bahirawakanda Temple',
      distanceKm: 8.8,
      driveTimeLabel: '25 min drive',
      description:
        'Iconic hilltop monastery featuring the monumental white seated Buddha overlooking Kandy city.',
      imageId: MEDIA.kandyTusker,
      sortOrder: 7,
      isPublished: true,
    },
    {
      id: seedUuid(1, 8),
      name: 'Royal Botanical Garden',
      distanceKm: 9.1,
      driveTimeLabel: '28 min drive',
      description:
        'Peradeniya’s celebrated 147-acre botanical gardens renowned for palm avenues, orchids, and the Mahaweli bend.',
      imageId: MEDIA.hospitality,
      sortOrder: 8,
      isPublished: true,
    },
  ];

  const testimonials: SeedTestimonial[] = [
    {
      id: seedUuid(2, 1),
      guestName: 'Claire & Thomas Whitfield',
      originCountry: 'United Kingdom',
      sourceLabel: 'Booking.com',
      roomLabel: 'Grand Deluxe Family Suite',
      rating: 5,
      quote:
        'Waking up above the clouds at 2,500 ft while Kandy glowed softly below was unforgettable. Breakfast on the terrace and the sunrise Hanthana hike arranged by the team were highlights of our three weeks in Sri Lanka.',
      avatarMediaId: MEDIA.roomGrand,
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: seedUuid(2, 2),
      guestName: 'Kasun & Dilini Jayasinghe',
      originCountry: 'Sri Lanka',
      sourceLabel: 'Direct',
      roomLabel: 'Deluxe Double Room',
      rating: 5,
      quote:
        'Only fifteen minutes from Kandy town yet completely surrounded by misty tea hills and silence. Booking directly was seamless, the rooms are spotless, and the Sri Lankan dinner felt genuinely home-cooked.',
      avatarMediaId: MEDIA.roomDeluxe,
      sortOrder: 2,
      isPublished: true,
    },
    {
      id: seedUuid(2, 3),
      guestName: 'Henrik Lindqvist',
      originCountry: 'Germany',
      sourceLabel: 'TripAdvisor',
      roomLabel: 'Twin Brown Room',
      rating: 5,
      quote:
        'Warm hospitality from arrival tea to Kandy train station drop-off. Having Dunumadalawa Forest just a short walk away makes morning strolls magical.',
      avatarMediaId: MEDIA.roomTwinBrown,
      sortOrder: 3,
      isPublished: true,
    },
  ];

  const faqItems: SeedFaqItem[] = [
    {
      id: seedUuid(3, 1),
      pageScope: 'HOME',
      question: 'What are check-in and check-out times at The Grand Hanthana?',
      answer:
        'Check-in opens from 14:00 (2:00 PM) and check-out is until 11:00 (11:00 AM) Asia/Colombo time. Early check-in or late check-out can be requested subject to room readiness.',
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: seedUuid(3, 2),
      pageScope: 'HOME',
      question: 'How far is the hotel from Kandy town and the Temple of the Tooth?',
      answer:
        'We sit peacefully at 2,500 ft in Hanthana, approximately 4.3 km (about 15 minutes by vehicle) from Sri Dalada Maligawa, Kandy Lake, and Kandy Railway Station.',
      sortOrder: 2,
      isPublished: true,
    },
    {
      id: seedUuid(3, 3),
      pageScope: 'BOOKING',
      question: 'Do I pay online when submitting a direct booking request?',
      answer:
        'No — direct booking requires $0 today. Submitting your request places an immediate 24-hour provisional hold on your selected room unit while our reservations team reviews and confirms via email and WhatsApp. Payment is settled at the property or via bank transfer upon confirmation.',
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: seedUuid(3, 4),
      pageScope: 'BOOKING',
      question: 'How do Sri Lankan Resident (LKR) and International (USD) rates work?',
      answer:
        'Sri Lankan citizens and resident visa holders receive dedicated LKR rates (defaulting to Room Only with optional BB/HB/FB upgrades and 10% service charge), while international guests see transparent USD rates with Bed & Breakfast included by default and 0% service charge. Valid Sri Lankan NIC or Resident Visa is verified at check-in for Resident rates.',
      sortOrder: 2,
      isPublished: true,
    },
    {
      id: seedUuid(3, 5),
      pageScope: 'BOOKING',
      question: 'What is your child stay and meal policy?',
      answer:
        'Infants and young children aged 0–5 stay and dine complimentary when sharing existing bedding. Children aged 6–12 receive a 50% meal plan discount and optional extra-bed pricing where room capacity allows.',
      sortOrder: 3,
      isPublished: true,
    },
    {
      id: seedUuid(3, 6),
      pageScope: 'CONTACT',
      question: 'Can you arrange Bandaranaike Airport (CMB) or Kandy Railway Station pickups?',
      answer:
        'Yes. You can add private airport or Kandy station transfers directly in Step 3 of our booking flow or message our concierge on +94 71 023 2344 with your flight or train arrival time.',
      sortOrder: 1,
      isPublished: true,
    },
    {
      id: seedUuid(3, 7),
      pageScope: 'CONTACT',
      question: 'Is private parking available at the hilltop property?',
      answer:
        'Yes, complimentary on-site private parking is available for guests arriving by car or van.',
      sortOrder: 2,
      isPublished: true,
    },
  ];

  const cmsPages: SeedCmsPage[] = [
    {
      slug: 'home',
      metaTitle:
        'The Grand Hanthana | Luxury Boutique Hilltop Hotel in Kandy, Sri Lanka',
      metaDescription:
        'Perched at 2,500 ft in Hanthana overlooking Kandy, The Grand Hanthana offers misty tea-valley rooms, Ceylon dining, and commission-free direct reservations.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Hanthana, Kandy · 2,500 ft Above Sea Level',
          headlinePrimary: 'Above the mist,',
          headlineMuted: 'tea hills and Kandy below.',
          subtitle:
            'An intimate hillside sanctuary overlooking Kandy’s emerald canopy—where unhurried mornings begin with single-estate Ceylon tea and panoramic ridge views.',
          ctaLabel: 'Check availability',
          ctaHref: '/book',
          imageUrl: '/images/seed/hero-hanthana.webp',
          imageAlt:
            'Morning mist drifting over the Hanthana tea ridge from The Grand Hanthana terrace',
          secondaryCtaLabel: 'Explore rooms',
          secondaryCtaHref: '/accommodation',
        }),
        makeSection('outside_bento', 2, {
          eyebrow: 'Life at 2,500 Feet',
          headlinePrimary: 'Cloud forest air,',
          headlineMuted: 'fifteen minutes from Kandy.',
          description:
            'Surrounded by Dunumadalawa’s protected canopy and historic Hantana tea slopes, every terrace frames shifting highland light.',
          highlights: [
            {
              title: '0.5 km to Dunumadalawa Forest',
              description:
                'Step directly into shaded watershed trails alive with endemic birdsong and morning mist.',
              iconKey: 'trees',
            },
            {
              title: 'Panoramic Ridge Views',
              description:
                'Elevated 2,500 ft vistas looking out across Hanthana peaks and Kandy’s distant lights.',
              iconKey: 'mountain',
            },
            {
              title: 'Direct Reserve · $0 Today',
              description:
                'Instant 24-hour provisional room hold with personal confirmation via email and WhatsApp.',
              iconKey: 'shield',
            },
          ],
          images: [
            {
              url: '/images/seed/hanthana-valley-sunrise.webp',
              alt: 'Golden sunburst through morning mist in the Hanthana valley',
              caption: 'Dawn mist rolling through the Hanthana valley',
            },
            {
              url: '/images/seed/hero-hanthana.webp',
              alt: 'Emerald Ceylon tea estates climbing the Hanthana peaks',
              caption: 'Panoramic Hanthana tea hills',
            },
            {
              url: '/images/seed/outside-terrace.webp',
              alt: 'Candlelit terrace lounge overlooking misty Hanthana hills',
              caption: 'Upper ridge viewing terrace',
            },
            {
              url: '/images/seed/hanthana-tea-harvest.webp',
              alt: 'Ceylon tea harvest along misty mountain slopes',
              caption: 'Neighboring Hanthana tea estates',
            },
            {
              url: '/images/seed/about-hero.webp',
              alt: 'Sea of clouds drifting above the Kandy highlands',
              caption: 'Above the clouds at 2,500 ft',
            },
          ],
        }),
        makeSection('dining', 3, {
          eyebrow: 'Ceylon Kitchen & Tea Table',
          headlinePrimary: 'Highland flavours,',
          headlineMuted: 'served fresh above the valley.',
          body: 'Begin the morning with warm hoppers, estate fruit, and artisanal Kandy leaf tea—followed by slow-simmered clay-pot curries or comfort classics as cool mist settles over the terrace.',
          highlights: [
            'Flexible Room Only, Bed & Breakfast, Half Board, or Full Board plans',
            'Single-estate Ceylon teas brewed fresh throughout the day',
            'Children aged 0–5 dine free; 50% meal savings for ages 6–12',
          ],
          ctaLabel: 'View stay experiences',
          ctaHref: '/experiences',
          imageUrl: '/images/seed/dining-table.webp',
          imageAlt: 'Traditional Sri Lankan breakfast served overlooking Hanthana hills',
          secondaryImageUrl: '/images/seed/dining-tea.webp',
          secondaryImageAlt: 'Freshly brewed Ceylon tea pour in glass teapot',
        }),
        makeSection('day_timeline', 4, {
          eyebrow: 'Rhythm of the Hills',
          headlinePrimary: 'A day at Hanthana,',
          headlineMuted: 'from first mist to starlight.',
          entries: [
            {
              timeLabel: '06:00',
              title: 'Dawn on the Ridge',
              description:
                'Watch silver mist lift off the tea valleys with a steaming pot of single-estate Ceylon Pekoe on your balcony.',
            },
            {
              timeLabel: '08:30',
              title: 'Terrace Breakfast & Forest Walk',
              description:
                'Enjoy highland fruit and freshly made hoppers before strolling 500 metres into Dunumadalawa Forest Reserve.',
            },
            {
              timeLabel: '14:00',
              title: 'Sacred Kandy & Tea Heritage',
              description:
                'Venture fifteen minutes downhill to Sri Dalada Maligawa, Kandy Lake, or the nearby Ceylon Tea Museum.',
            },
            {
              timeLabel: '19:30',
              title: 'Candlelit Highland Dinner',
              description:
                'Return to cool 2,500 ft mountain air for clay-pot curries and quiet stargazing above the valley.',
            },
          ],
        }),
        makeSection('heritage_story', 5, {
          eyebrow: 'Our Sanctuary',
          headlinePrimary: 'Crafted in 2024,',
          headlineMuted: 'for unhurried hillside stays.',
          body: 'Established in 2024 along quiet Dunumadalawa Road, The Grand Hanthana was built with a singular intention: to offer the serenity of a private tea-country residence while keeping Kandy’s cultural landmarks within easy fifteen-minute reach.',
          quote:
            'True highland hospitality is measured in quiet mornings, warm welcomes, and the view that lingers long after checkout.',
          ctaLabel: 'Read our story',
          ctaHref: '/about',
          primaryImageUrl: '/images/seed/heritage-main.webp',
          primaryImageAlt: 'Warm timber architecture of The Grand Hanthana exterior',
          secondaryImageUrl: '/images/seed/heritage-detail.webp',
          secondaryImageAlt: 'Handcrafted teak lounge interior at The Grand Hanthana',
          floatingImages: [
            {
              url: '/images/seed/about-story.webp',
              alt: 'Warm colonial lobby and welcoming Kandyan hospitality',
            },
            {
              url: '/images/seed/room-1.webp',
              alt: 'Grand Deluxe Family Suite overlooking misty hills',
            },
            {
              url: '/images/seed/dining-table.webp',
              alt: 'Candlelit terrace dining above Kandy',
            },
            {
              url: '/images/seed/hanthana-tea-harvest.webp',
              alt: 'Misty Hanthana Ceylon tea slopes',
            },
          ],
        }),
        makeSection('arrival', 6, {
          eyebrow: 'Getting Here',
          headlinePrimary: 'Easy ascent,',
          headlineMuted: 'worlds away from city rush.',
          description:
            'Located at No 72/17, Dunumadalawa Road, Hanthana, Kandy (7.2805° N, 80.6277° E). Private pickups from Bandaranaike International Airport or Kandy Railway Station can be added directly when booking.',
          directions: [
            {
              mode: 'Train',
              title: 'From Kandy Railway Station',
              durationLabel: '15 min · 4.3 km',
              details:
                'Ascend scenic Dunumadalawa Road past the Ceylon Tea Museum turnoff straight to our private gated driveway.',
            },
            {
              mode: 'Air',
              title: 'From Colombo Airport (BIA / CMB)',
              durationLabel: '3–3.5 hrs via E04 / A1',
              details:
                'Book our private air-conditioned BIA Airport Transfer in Step 3 for effortless door-to-door arrival.',
            },
          ],
          ctaLabel: 'Contact & map directions',
          ctaHref: '/contact',
        }),
        makeSection('pre_footer', 7, {
          eyebrow: 'Direct Reservations',
          headlinePrimary: 'Find your room',
          headlineMuted: 'above the clouds.',
          description:
            'Reserve directly with instant provisional hold, transparent LKR or USD rates, and $0 payable online today.',
          primaryCtaLabel: 'Book direct now',
          primaryCtaHref: '/book',
          secondaryCtaLabel: 'Message on WhatsApp',
          secondaryCtaHref: '/contact',
        }),
        makeSection('menu_showcase', 8, {
          eyebrow: 'The Grand Hanthana',
          featuredCard: {
            title: 'The Sanctuary',
            subtitle: 'Perched at 2,500 ft above Kandy’s misty tea hills.',
            href: '/about',
            imageUrl: '/images/seed/hero-hanthana.webp',
            imageAlt: 'Sunrise over Hanthana tea hills and Kandy peaks',
          },
          topCard: {
            title: 'Rooms & Suites',
            subtitle: 'Six serene sanctuaries with mountain balconies.',
            href: '/accommodation',
            imageUrl: '/images/seed/room-1.webp',
            imageAlt: 'Grand Deluxe Family Suite with panoramic balcony',
          },
          bottomCard: {
            title: 'Hanthana & Kandy',
            subtitle: 'Cloud-forest trails, tea estates & Sacred Kandy.',
            href: '/experiences',
            imageUrl: '/images/seed/kandy-temple.webp',
            imageAlt: 'Illuminated Sri Dalada Maligawa reflected on Kandy Lake',
          },
        }),
      ],
    },
    {
      slug: 'about',
      metaTitle: 'About Us | The Grand Hanthana Kandy',
      metaDescription:
        'Discover the story, hospitality philosophy, and highland setting of The Grand Hanthana at 2,500 ft in Hanthana, Kandy.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Established 2024 · Hanthana, Kandy',
          headlinePrimary: 'Quiet sanctuary,',
          headlineMuted: 'rooted in Kandyan warmth.',
          subtitle:
            'Perched beside Dunumadalawa’s emerald reserve at 2,500 ft, The Grand Hanthana brings together intimate scale, sincere local hospitality, and restorative stillness.',
          ctaLabel: 'Browse suites & rooms',
          ctaHref: '/accommodation',
          imageUrl: '/images/seed/about-hero.webp',
          imageAlt: 'The Grand Hanthana hillside facade framed by tropical trees',
        }),
        makeSection('about_story', 2, {
          eyebrow: 'Our Story',
          headlinePrimary: 'Born from a love',
          headlineMuted: 'of Hanthana’s misty mornings.',
          paragraphs: [
            'Opened in 2024 at No 72/17, Dunumadalawa Road, The Grand Hanthana was envisioned as a peaceful counterpoint to bustling city hotels—high enough in the Hanthana foothills for crisp evening air, yet close enough to reach the Temple of the Tooth within fifteen minutes.',
            'With six distinctive room categories and attentive, unhurried service, every stay is personal—whether you are embarking on the Hanthana ridge trail at sunrise, travelling as a family, or pausing midway along Sri Lanka’s iconic hill-country rail route.',
          ],
          imageUrl: '/images/seed/about-story.webp',
          imageAlt: 'Sunlit lounge overlooking Hanthana greenery',
          floatingImages: [
            {
              url: '/images/seed/about-story.webp',
              alt: 'Colonial timber lounge and Kandyan hospitality',
            },
            {
              url: '/images/seed/room-2.webp',
              alt: 'Deluxe Double Room mountain sunrise balcony',
            },
            {
              url: '/images/seed/kandy-temple.webp',
              alt: 'Temple of the Sacred Tooth Relic on Kandy Lake',
            },
            {
              url: '/images/seed/hanthana-valley-sunrise.webp',
              alt: 'Golden rays piercing Hanthana valley mist',
            },
          ],
        }),
        makeSection('about_values', 3, {
          eyebrow: 'Hospitality Principles',
          headlinePrimary: 'Thoughtful details,',
          headlineMuted: 'never hurried.',
          values: [
            {
              title: 'Genuine Kandyan Welcome',
              description:
                'Every guest is greeted personally with chilled or hot Ceylon hospitality and direct WhatsApp concierge access throughout their stay.',
              iconKey: 'heart',
            },
            {
              title: 'Transparent Direct Value',
              description:
                'Fair, dedicated Sri Lankan Resident (LKR) and International (USD) tiers with zero hidden commission markups.',
              iconKey: 'sparkles',
            },
            {
              title: 'Nature-First Setting',
              description:
                'Bordering Dunumadalawa’s watershed forest, we protect quiet nights, local birdlife, and clean mountain views.',
              iconKey: 'leaf',
            },
          ],
        }),
        makeSection('about_timeline', 4, {
          eyebrow: 'A Morning Here',
          headlinePrimary: 'Moments that linger,',
          headlineMuted: 'hour by hour.',
          milestones: [
            {
              yearOrTime: '06:15',
              title: 'First Light Across the Tea Hills',
              description:
                'Cool mist parts over the ridge as kettle steam rises on the veranda.',
            },
            {
              yearOrTime: '08:00',
              title: 'Fresh Highland Breakfast',
              description:
                'Kithul treacle, curd, hoppers, and orchard fruits prepared to order.',
            },
            {
              yearOrTime: '11:00',
              title: 'Trails or Heritage Excursions',
              description:
                'Wander into Dunumadalawa Reserve or head down to Kandy Lake and Peradeniya.',
            },
          ],
        }),
        makeSection('pre_footer', 5, {
          eyebrow: 'Plan Your Stay',
          headlinePrimary: 'Wake up at',
          headlineMuted: '2,500 feet.',
          primaryCtaLabel: 'Check room availability',
          primaryCtaHref: '/book',
        }),
      ],
    },
    {
      slug: 'accommodation',
      metaTitle: 'Accommodation & Suites | The Grand Hanthana Kandy',
      metaDescription:
        'Explore all 6 room categories at The Grand Hanthana—from our 55 sqm Grand Deluxe Family Suite to quiet Twin rooms in Hanthana, Kandy.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Rooms & Suites',
          headlinePrimary: 'Rest above Kandy,',
          headlineMuted: 'wake to misty tea ridges.',
          subtitle:
            'Six serene room categories tailored for couples, families, and hill-country explorers—with transparent Resident (LKR) and International (USD) rates.',
          ctaLabel: 'Book direct · $0 today',
          ctaHref: '/book',
          imageUrl: '/images/seed/rooms-hero.webp',
          imageAlt: 'Grand Deluxe Family Suite interior with panoramic windows',
        }),
        makeSection('day_timeline', 2, {
          eyebrow: 'A day here',
          headlinePrimary: 'Slow mornings,',
          headlineMuted: 'late evenings',
          entries: [
            {
              timeLabel: 'Morning',
              title: 'Morning',
              description:
                'Fresh single-estate Ceylon tea on your private balcony and highland breakfast as mist clears from the ridge.',
              imageUrl: '/images/seed/hanthana-tea-harvest.webp',
              imageAlt: 'Morning mist over Hanthana Ceylon tea hills',
            },
            {
              timeLabel: 'Afternoon',
              title: 'Afternoon',
              description:
                'Quiet walks into Dunumadalawa cloud forest, a calm afternoon book, and cool mountain air.',
              imageUrl: '/images/seed/about-hero.webp',
              imageAlt: 'Sea of clouds across the Hanthana mountain slopes',
            },
            {
              timeLabel: 'Evening',
              title: 'Evening',
              description:
                'Candlelit Kandyan dining on our panoramic terrace as lanterns glow above Kandy valley.',
              imageUrl: '/images/seed/outside-terrace.webp',
              imageAlt: 'Candlelit evening dining on The Grand Hanthana terrace',
            },
          ],
        }),
        makeSection('pre_footer', 3, {
          eyebrow: 'Direct Reservations',
          headlinePrimary: 'Choose your room,',
          headlineMuted: 'then your dates.',
          description:
            'Single-estate Ceylon tea at dawn, misty ridge views, and $0 charged today with a complimentary 24-hour hold.',
          primaryCtaLabel: 'Check availability',
          primaryCtaHref: '/book',
          secondaryCtaLabel: 'Ask us a question',
          secondaryCtaHref: '/contact',
          imageUrl: '/images/seed/hero-hanthana.webp',
          imageAlt: 'Golden morning light over the Hanthana tea hills',
        }),
      ],
    },
    {
      slug: 'experiences',
      metaTitle: 'Experiences & Kandy Attractions | The Grand Hanthana',
      metaDescription:
        'Sunrise Hanthana ridge treks, Dunumadalawa cloud-forest walks, Ceylon tea tastings, and proximity to Sri Dalada Maligawa & Royal Botanical Gardens.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Experiences',
          headlinePrimary: 'Something to discover,',
          headlineMuted: 'if you want to',
          subtitle:
            'Small, personal outings led by locals who know Hanthana and Kandy, arranged directly by our house.',
          ctaLabel: 'Ask about an experience',
          ctaHref: '/contact',
          imageUrl: '/images/seed/experiences-hero.webp',
          imageAlt: 'Hanthana sunrise ridge hiking trail surrounded by tea bushes',
        }),
        makeSection('pre_footer', 2, {
          eyebrow: 'Concierge Planning',
          headlinePrimary: 'Plan your days',
          headlineMuted: 'before you arrive.',
          description:
            'Tell us which hikes, Ceylon tea tastings, or Kandy outings interest you and when you are staying, and our house team will arrange times that fit.',
          primaryCtaLabel: 'Ask about an experience',
          primaryCtaHref: '/contact',
          secondaryCtaLabel: 'Check availability',
          secondaryCtaHref: '/book',
        }),
      ],
    },
    {
      slug: 'gallery',
      metaTitle: 'Photo Gallery | The Grand Hanthana Kandy',
      metaDescription:
        'View photography of The Grand Hanthana rooms, hilltop architecture, Ceylon dining, and Hanthana forest surroundings.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Visual Journal',
          headlinePrimary: 'Light, timber,',
          headlineMuted: 'and highland mist.',
          subtitle:
            'A glimpse inside our suites, open-air terraces, dining table, and the living mountain canopy of Hanthana.',
          ctaLabel: 'Check availability',
          ctaHref: '/book',
          imageUrl: '/images/seed/gallery-hero.webp',
          imageAlt: 'Evening lantern light across The Grand Hanthana terrace',
        }),
        makeSection('pre_footer', 2, {
          eyebrow: 'Stay With Us',
          headlinePrimary: 'Experience the view',
          headlineMuted: 'in person.',
          primaryCtaLabel: 'Reserve direct',
          primaryCtaHref: '/book',
        }),
      ],
    },
    {
      slug: 'contact',
      metaTitle: 'Contact & Directions | The Grand Hanthana Kandy',
      metaDescription:
        'Reach The Grand Hanthana reservations on +94 71 023 2344 or info@grandhanthana.com, get directions to Dunumadalawa Road, and send an enquiry.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Reservations & Concierge',
          headlinePrimary: 'Speak directly',
          headlineMuted: 'with our Kandy team.',
          subtitle:
            'Whether arranging a group family stay, airport transfer, or sunrise trek, our hilltop team responds promptly via email and WhatsApp.',
          ctaLabel: 'Check room availability',
          ctaHref: '/book',
          imageUrl: '/images/seed/contact-hero.webp',
          imageAlt: 'Welcome reception desk at The Grand Hanthana',
        }),
        makeSection('arrival', 2, {
          eyebrow: 'Hilltop Location',
          headlinePrimary: 'Find us along',
          headlineMuted: 'Dunumadalawa Road.',
          description:
            'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka. Coordinates: 7.2804565, 80.6276856.',
          directions: [
            {
              mode: 'Car / Tuk-Tuk',
              title: 'From Kandy City Centre',
              durationLabel: '15 min · 4.3 km',
              details:
                'Follow Peradeniya Road south, turn onto Hantana Road past the Ceylon Tea Museum junction, and continue up Dunumadalawa Road.',
            },
            {
              mode: 'Transfer',
              title: 'Private Airport or Rail Pickup',
              durationLabel: 'Arranged on request',
              details:
                'Add Bandaranaike Airport (CMB) or Kandy Railway Station transfers during checkout or mention your arrival time in the enquiry form.',
            },
          ],
        }),
      ],
    },
    {
      slug: 'book',
      metaTitle: 'Direct Reservations ($0 Today) | The Grand Hanthana',
      metaDescription:
        'Check live room availability and place a 24-hour provisional hold at The Grand Hanthana with zero upfront online payment.',
      sections: [
        makeSection('hero', 1, {
          eyebrow: 'Direct Reservation · $0 Today',
          headlinePrimary: 'Reserve directly,',
          headlineMuted: 'pay at the property.',
          subtitle:
            'Select your dates and country for live continuous-unit availability and transparent LKR or USD pricing—no card required today.',
          ctaLabel: 'Need help? Contact us',
          ctaHref: '/contact',
          imageUrl: '/images/seed/book-hero.webp',
          imageAlt: 'Mist rolling across the Hanthana valley from a private balcony',
        }),
      ],
    },
    {
      slug: 'privacy-policy',
      metaTitle: 'Privacy Policy | The Grand Hanthana Kandy',
      metaDescription:
        'How The Grand Hanthana collects, protects, and uses guest booking and enquiry information.',
      sections: [
        makeSection('legal_body', 1, {
          title: 'Privacy Policy',
          effectiveDate: '2026-12-01',
          summary:
            'Your privacy matters to us. This policy outlines how The Grand Hanthana collects, safeguards, and processes personal information across direct reservations and enquiries.',
          bodyMarkdown: [
            '## 1. Information We Collect',
            'When you submit a direct reservation request or contact enquiry at **The Grand Hanthana** (`No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka`), we collect only the details necessary to arrange your stay: your full name, email address, WhatsApp/telephone number, country of residence, stay dates, party size, meal preferences, and optional arrival or transfer notes.',
            '',
            '## 2. How We Use Your Information',
            '- Confirming provisional holds, managing room allocations, and communicating via email or WhatsApp regarding your stay.',
            '- Coordinating optional airport or railway pickups and guided excursions requested by you.',
            '- Complying with Sri Lankan hospitality and guest registration obligations upon check-in.',
            '',
            '## 3. Data Security & Retention',
            'We do not sell or rent guest data to third-party marketers. Sensitive integration credentials are encrypted at rest, administrative access is protected by role-based access controls, and guest records are retained only as long as required for reservation fulfilment and statutory accounting.',
            '',
            '## 4. Cookies & Analytics',
            'Essential cookies are used solely for authenticated staff sessions in the administration portal. Guest currency/residency preference is stored locally in your browser. Where analytics are enabled by property management, aggregate visit metrics are collected without selling personal profiles.',
            '',
            '## 5. Contact & Data Requests',
            'To access, correct, or request deletion of your personal reservation details, please email **info@grandhanthana.com** or call **+94 81 450 5385**.',
          ].join('\n'),
        }),
      ],
    },
    {
      slug: 'terms-and-conditions',
      metaTitle: 'Terms & Conditions | The Grand Hanthana Kandy',
      metaDescription:
        'Property terms, check-in/out times, child policies, house rules, and cancellation guidelines for The Grand Hanthana.',
      sections: [
        makeSection('legal_body', 1, {
          title: 'Terms & Conditions',
          effectiveDate: '2026-12-01',
          summary:
            'House rules, check-in and check-out schedule, occupancy limits, and liability terms governing stays at The Grand Hanthana.',
          bodyMarkdown: [
            '## 1. Check-In & Check-Out',
            '- **Standard Check-In:** From **14:00 (2:00 PM)** (`Asia/Colombo`).',
            '- **Standard Check-Out:** Until **11:00 (11:00 AM)**.',
            '- Guests are required to present a valid Passport (international travellers) or Sri Lankan National Identity Card / Resident Visa (resident guests) at check-in.',
            '',
            '## 2. Child Policy & Occupancy',
            '- Children aged **0–5 years** stay and enjoy complimentary meals when sharing existing bedding.',
            '- Children aged **6–12 years** qualify for a **50% meal plan discount** and applicable extra-bed pricing where room capacity permits.',
            '- Maximum room occupancy limits must be observed for comfort and safety.',
            '',
            '## 3. Property Conduct & Quiet Hours',
            'The Grand Hanthana is a peaceful hillside retreat bordering the Dunumadalawa Forest Reserve. Quiet hours are observed from **22:00 to 07:00**. Smoking inside enclosed bedrooms is strictly prohibited; designated outdoor terrace areas are available.',
            '',
            '## 4. Damage & Belongings',
            'Guests are kindly responsible for any intentional or negligent damage to property furnishings or equipment. While every care is taken to maintain a secure estate, the property is not liable for unattended valuables left outside locked safes.',
            '',
            '## 5. Governing Law',
            'These terms are governed by the laws of the Democratic Socialist Republic of Sri Lanka. Enquiries may be directed to **info@grandhanthana.com**.',
          ].join('\n'),
        }),
      ],
    },
    {
      slug: 'booking-terms',
      metaTitle: 'Direct Booking Terms | The Grand Hanthana Kandy',
      metaDescription:
        'Provisional 24-hour hold policy, Resident LKR vs International USD pricing rules, and cancellation terms for direct reservations.',
      sections: [
        makeSection('legal_body', 1, {
          title: 'Direct Booking Terms & Hold Policy',
          effectiveDate: '2026-12-01',
          summary:
            'Understand how our $0 today 24-hour provisional hold, dual-tier pricing, and reservation confirmation process work.',
          bodyMarkdown: [
            '## 1. $0 Today Provisional Hold',
            'Submitting a booking request on **grandhanthana.com** places an immediate **24-hour provisional hold** on your allocated room unit(s) with **$0 charged online today**. Our reservations team reviews your request and sends an official email and WhatsApp confirmation.',
            '',
            '## 2. Hold Expiry & Confirmation',
            'If a provisional hold is not confirmed or further arrangements are not agreed within the 24-hour hold window, the room unit automatically releases back into public inventory. You may inspect your live status anytime via the signed booking status link sent to your email.',
            '',
            '## 3. Resident (LKR) & International (USD) Rate Tiers',
            '- **Sri Lankan Resident Rates (LKR):** Reserved exclusively for Sri Lankan citizens and valid Sri Lankan Resident Visa holders (verified at check-in). Subject to **10% service charge**; rooms default to Room Only with optional meal upgrades.',
            '- **International Rates (USD):** Quoted in USD (or approximate LKR display) with **Bed & Breakfast** included by default and **0% service charge**.',
            '- If a guest selects Resident rates without valid Sri Lankan residency documentation at check-in, prevailing International rates will apply.',
            '',
            '## 4. Modifications & Cancellations',
            'To amend dates, meal plans, airport transfers, or cancel a confirmed direct reservation, contact **info@grandhanthana.com** or WhatsApp **+94 71 023 2344** citing your booking reference (`GH-YYYY-XXXX`).',
          ].join('\n'),
        }),
      ],
    },
  ];

  return {
    mediaAssets,
    galleryItems,
    siteSetting,
    mealPlans,
    roomCategories,
    extraServices,
    experiences,
    attractions,
    testimonials,
    faqItems,
    cmsPages,
  };
}
