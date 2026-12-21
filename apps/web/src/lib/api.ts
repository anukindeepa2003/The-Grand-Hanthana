import { DEFAULT_THEME_TOKENS } from '@hanthana/shared';
import type {
  BootstrapData,
  CmsPageData,
  ExtraServiceDto,
  GuestBookingStatus,
  MealPlanDto,
  PublicAttraction,
  PublicExperience,
  PublicFaqItem,
  PublicGalleryItem,
  PublicRoomCategory,
  PublicTestimonial,
} from './types';

function getServerApiBase(): string {
  return (
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://127.0.0.1:4000/api'
  ).replace(/\/+$/, '');
}

export function getClientApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/+$/, '');
}

export const FALLBACK_BOOTSTRAP: BootstrapData = {
  themeTokens: DEFAULT_THEME_TOKENS,
  menuShowcase: {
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
  },
  pages: [
    { slug: 'home', metaTitle: 'The Grand Hanthana | Luxury Mountain Sanctuary in Kandy' },
    { slug: 'about', metaTitle: 'About Us | The Grand Hanthana' },
    { slug: 'accommodation', metaTitle: 'Accommodation | The Grand Hanthana' },
    { slug: 'experiences', metaTitle: 'Experiences & Facilities | The Grand Hanthana' },
    { slug: 'gallery', metaTitle: 'Gallery | The Grand Hanthana' },
    { slug: 'contact', metaTitle: 'Location & Contact | The Grand Hanthana' },
    { slug: 'book', metaTitle: 'Reserve Your Stay | The Grand Hanthana' },
  ],
  settings: {
    propertyName: 'The Grand Hanthana',
    tagline: 'A Luxury Mountain Sanctuary Above the Clouds in Kandy',
    address: 'No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka',
    elevationLabel: '2,500 FT',
    establishedYear: '2024',
    phoneLandline: '+94 81 450 5385',
    phoneMobile: '+94 71 023 2344',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    googleMapsEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3957.5615024443916!2d80.6276856!3d7.2804565!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae3662d51d8b671%3A0xc47e8d7d9e51e9b!2sThe%20Grand%20Hanthana!5e0!3m2!1sen!2slk!4v1714567890',
    latitude: 7.2804565,
    longitude: 80.6276856,
    socialLinksJson: {
      facebook: 'https://www.facebook.com/share/1CVJgTpNQy/?mibextid=wwXIfr',
      instagram: 'https://www.instagram.com/thegrandhanthana',
      tiktok: 'https://www.tiktok.com/@the.grand.hanthana',
    },
    timezone: 'Asia/Colombo',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    sameDayCutoffHour: 9,
    minNights: 1,
    maxNights: 30,
    pendingHoldHours: 24,
    directBookingEnabled: true,
    otaLinksAdminEnabled: true,
    otaFallbackEnabled: true,
    enableResidentTier: true,
    usdToLkrRate: 320,
    residentServiceChargePct: 10,
    internationalServiceChargePct: 0,
    freeChildMaxAge: 5,
    childMealDiscountMaxAge: 12,
    childMealDiscountPct: 50,
    extraChildBedRateUsd: 15,
    extraChildBedRateLkr: 4500,
    whatsappGuestInquiryTemplate:
      'Hello The Grand Hanthana! I just submitted booking request {{bookingRef}} for {{checkInDate}} to {{checkOutDate}}.',
    themeTokensJson: DEFAULT_THEME_TOKENS,
    defaultMetaTitle: 'The Grand Hanthana | Luxury Mountain Sanctuary in Kandy, Sri Lanka',
    defaultMetaDescription:
      'Boutique mountain hotel nestled in the misty Hanthana range of Kandy, Sri Lanka. Reserve direct with transparent rates and panoramic mountain views.',
    ga4MeasurementId: null,
    gscVerificationToken: null,
    turnstileSiteKey: null,
    turnstileEnabled: false,
  },
};

export async function serverApiGet<T>(
  path: string,
  tags: string[] = ['cms'],
): Promise<T | null> {
  try {
    const res = await fetch(`${getServerApiBase()}${path}`, {
      next: { tags, revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getBootstrap(): Promise<BootstrapData> {
  const data = await serverApiGet<BootstrapData>('/cms/bootstrap', ['cms', 'settings']);
  if (!data?.settings) return FALLBACK_BOOTSTRAP;
  return {
    ...data,
    themeTokens: { ...DEFAULT_THEME_TOKENS, ...(data.themeTokens ?? data.settings.themeTokensJson) },
  };
}

export async function getCmsPage(slug: string): Promise<CmsPageData | null> {
  const data = await serverApiGet<{ page: CmsPageData }>(`/cms/pages/${slug}`, [
    'cms',
    `page:${slug}`,
  ]);
  return data?.page ?? null;
}

export async function getRooms(): Promise<PublicRoomCategory[]> {
  const data = await serverApiGet<{ items: PublicRoomCategory[] }>('/rooms', ['rooms']);
  return data?.items ?? [];
}

export async function getRoomBySlug(
  slug: string,
): Promise<{ room: PublicRoomCategory; relatedRooms: PublicRoomCategory[] } | null> {
  const data = await serverApiGet<{
    room: PublicRoomCategory;
    relatedRooms?: PublicRoomCategory[];
  }>(`/rooms/${slug}`, ['rooms', `room:${slug}`]);
  if (!data?.room) return null;
  return { room: data.room, relatedRooms: data.relatedRooms ?? [] };
}

export async function getPricingConfig(): Promise<{
  mealPlans: MealPlanDto[];
  extras: ExtraServiceDto[];
}> {
  const data = await serverApiGet<{
    mealPlans?: MealPlanDto[];
    extras?: ExtraServiceDto[];
    extraServices?: ExtraServiceDto[];
  }>('/pricing-config', ['rooms', 'pricing', 'extras']);
  return {
    mealPlans: data?.mealPlans ?? [],
    extras: data?.extraServices ?? data?.extras ?? [],
  };
}

export async function getExperiences(): Promise<PublicExperience[]> {
  const data = await serverApiGet<{ items: PublicExperience[] }>('/cms/experiences', [
    'cms',
    'experiences',
  ]);
  return data?.items ?? [];
}

export async function getExperienceBySlug(slug: string): Promise<PublicExperience | null> {
  const data = await serverApiGet<{ experience: PublicExperience }>(
    `/cms/experiences/${slug}`,
    ['cms', 'experiences', `experience:${slug}`],
  );
  return data?.experience ?? null;
}

export async function getAttractions(): Promise<PublicAttraction[]> {
  const data = await serverApiGet<{ items: PublicAttraction[] }>('/cms/attractions', [
    'cms',
    'attractions',
  ]);
  return data?.items ?? [];
}

export async function getGallery(category?: string): Promise<PublicGalleryItem[]> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  const data = await serverApiGet<{ items: PublicGalleryItem[] }>(`/cms/gallery${query}`, [
    'cms',
    'gallery',
  ]);
  return data?.items ?? [];
}

export async function getTestimonials(): Promise<PublicTestimonial[]> {
  const data = await serverApiGet<{ items: PublicTestimonial[] }>('/cms/testimonials', [
    'cms',
    'testimonials',
  ]);
  return data?.items ?? [];
}

export async function getFaqs(scope?: string): Promise<PublicFaqItem[]> {
  const query = scope ? `?scope=${encodeURIComponent(scope)}` : '';
  const data = await serverApiGet<{ items: PublicFaqItem[] }>(`/cms/faqs${query}`, [
    'cms',
    'faqs',
  ]);
  return data?.items ?? [];
}

export async function getGuestBookingStatus(
  bookingRef: string,
  token: string,
): Promise<GuestBookingStatus | null> {
  try {
    const res = await fetch(
      `${getServerApiBase()}/bookings/status/${encodeURIComponent(bookingRef)}?token=${encodeURIComponent(token)}`,
      { cache: 'no-store', signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { booking?: GuestBookingStatus } & GuestBookingStatus;
    return data.booking ?? data;
  } catch {
    return null;
  }
}

export function resolveSection<T = Record<string, unknown>>(
  page: CmsPageData | null,
  sectionKey: string,
): T | null {
  if (!page?.sections) return null;
  const found = page.sections.find((s) => s.sectionKey === sectionKey && s.isVisible);
  return (found?.contentJson as T | undefined) ?? null;
}

export function getRoomImageSrc(room: PublicRoomCategory, index = 0): string {
  if (room.featuredImage?.storagePath) return room.featuredImage.storagePath;
  if (room.galleryImages?.[0]?.storagePath) return room.galleryImages[0].storagePath;
  const fallbackIdx = (index % 6) + 1;
  return `/images/seed/room-${fallbackIdx}.webp`;
}
