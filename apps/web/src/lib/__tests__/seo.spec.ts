import { describe, expect, it } from 'vitest';
import { FALLBACK_BOOTSTRAP } from '../api';
import { buildFaqJsonLd, buildHotelJsonLd, buildRoomJsonLd } from '../seo';
import type { PublicRoomCategory } from '../types';

describe('SEO JSON-LD builders', () => {
  it('builds valid Hotel schema with verified Kandy coordinates and address', () => {
    const ld = buildHotelJsonLd(FALLBACK_BOOTSTRAP.settings);
    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@type']).toBe('Hotel');
    expect(ld.name).toBe('The Grand Hanthana');
    expect(ld.geo.latitude).toBeCloseTo(7.2804565, 5);
    expect(ld.geo.longitude).toBeCloseTo(80.6276856, 5);
    expect(ld.checkinTime).toBe('14:00');
    expect(ld.checkoutTime).toBe('11:00');
  });

  it('builds valid HotelRoom schema with Offer price & USD currency', () => {
    const room = {
      id: 'r1',
      slug: 'grand-deluxe-family-suite',
      name: 'Grand Deluxe Family Suite',
      badgeLabel: 'SUITE',
      shortDescription: 'Mountain suite',
      fullDescription: 'Full desc',
      sizeSqm: 55,
      bedConfig: 'King + Daybed',
      viewLabel: 'Mountain View',
      amenitiesJson: [],
      includedPerksJson: [],
      intlBaseRateUsd: 130,
      intlBaseGuests: 2,
      intlMaxGuests: 4,
      intlExtraGuestRateUsd: 25,
      localBaseRateLkr: 35000,
      localBaseGuests: 2,
      localMaxGuests: 4,
      localExtraGuestRateLkr: 4500,
      bookingComUrl: null,
      otaToggleEnabled: true,
      activeUnitCount: 1,
      sortOrder: 1,
      metaTitle: 'Suite',
      metaDescription: 'Suite',
    } satisfies PublicRoomCategory;

    const ld = buildRoomJsonLd(room, FALLBACK_BOOTSTRAP.settings);
    expect(ld['@type']).toBe('HotelRoom');
    expect(ld.offers.price).toBe(130);
    expect(ld.offers.priceCurrency).toBe('USD');
    expect(ld.offers.availability).toBe('https://schema.org/InStock');
  });

  it('builds valid FAQPage schema', () => {
    const ld = buildFaqJsonLd([
      {
        id: 'f1',
        pageScope: 'HOME',
        question: 'Is breakfast included?',
        answer: 'Yes, complimentary Sri Lankan or Continental breakfast is included.',
        sortOrder: 1,
      },
    ]);
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(1);
    expect(ld.mainEntity[0].name).toBe('Is breakfast included?');
  });
});
