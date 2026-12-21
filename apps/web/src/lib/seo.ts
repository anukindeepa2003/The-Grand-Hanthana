import type { PublicFaqItem, PublicRoomCategory, PublicSiteSettings } from './types';

function getSiteOrigin(): string {
  return (process.env.PUBLIC_SITE_URL || 'https://grandhanthana.com').replace(/\/+$/, '');
}

export function buildHotelJsonLd(settings: PublicSiteSettings) {
  const origin = getSiteOrigin();
  const sameAs = Object.values(settings.socialLinksJson ?? {}).filter(
    (url): url is string => typeof url === 'string' && url.startsWith('http'),
  );

  return {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: settings.propertyName,
    description: settings.defaultMetaDescription,
    url: origin,
    telephone: settings.phoneLandline,
    email: settings.email,
    checkinTime: settings.checkInTime,
    checkoutTime: settings.checkOutTime,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
      addressLocality: 'Kandy',
      addressRegion: 'Central Province',
      addressCountry: 'LK',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: settings.latitude,
      longitude: settings.longitude,
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildRoomJsonLd(
  room: PublicRoomCategory,
  settings: PublicSiteSettings,
) {
  const origin = getSiteOrigin();
  const imageUrl = room.featuredImage?.storagePath
    ? `${origin}${room.featuredImage.storagePath}`
    : `${origin}/images/seed/rooms-hero.webp`;

  return {
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    name: room.name,
    description: room.shortDescription,
    url: `${origin}/accommodation/${room.slug}`,
    image: imageUrl,
    bed: room.bedConfig,
    floorSize: {
      '@type': 'QuantitativeValue',
      value: room.sizeSqm,
      unitCode: 'MTK',
    },
    occupancy: {
      '@type': 'QuantitativeValue',
      maxValue: room.intlMaxGuests,
    },
    offers: {
      '@type': 'Offer',
      price: room.intlBaseRateUsd,
      priceCurrency: 'USD',
      availability:
        room.activeUnitCount > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      url: `${origin}/book?room=${room.slug}`,
    },
    containedInPlace: {
      '@type': 'Hotel',
      name: settings.propertyName,
      url: origin,
    },
  };
}

export function buildFaqJsonLd(faqs: PublicFaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
