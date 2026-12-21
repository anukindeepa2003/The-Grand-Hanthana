import React from 'react';
import type { Metadata } from 'next';
import {
  getBootstrap,
  getCmsPage,
  getFaqs,
  getPricingConfig,
  getRooms,
  resolveSection,
} from '@/lib/api';
import { BookingWizard } from '@/components/booking/BookingWizard';
import { FaqAccordion } from '@/components/public/FaqAccordion';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('book')]);
  return {
    title: page?.metaTitle || `Reserve Your Stay | ${bootstrap.settings.propertyName}`,
    description:
      page?.metaDescription ||
      `Check live mountain room availability and reserve directly at ${bootstrap.settings.propertyName} with $0 today.`,
  };
}

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{
    room?: string;
    checkIn?: string;
    checkOut?: string;
    adults?: string;
    guests?: string;
    children?: string;
    infants?: string;
  }>;
}) {
  const sp = await searchParams;
  const [bootstrap, rooms, pricingConfig, termsPage, faqs] = await Promise.all([
    getBootstrap(),
    getRooms(),
    getPricingConfig(),
    getCmsPage('booking-terms'),
    getFaqs('BOOKING'),
  ]);

  const legal = resolveSection<{ bodyMarkdown?: string }>(termsPage, 'legal_body');
  const bookingTermsMarkdown =
    legal?.bodyMarkdown ||
    `Direct requests create a complimentary ${bootstrap.settings.pendingHoldHours}-hour provisional hold ($0 charged online). Our team confirms final availability via email and WhatsApp.\n\nCheck-in is from ${bootstrap.settings.checkInTime}; check-out is by ${bootstrap.settings.checkOutTime}. Free cancellation up to 48 hours before arrival.`;

  return (
    <div className="pt-28 pb-24">
      <div className="container-wide space-y-12">
        <div className="han-blur-stagger max-w-2xl space-y-3">
          <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">Direct Reservations</p>
          <h1 className="han-word-reveal text-display-h1">
            Plan your stay,{' '}
            <span className="text-[var(--ink-muted)]">book today, pay later</span>
          </h1>
          <p className="han-blur-item text-sm text-[var(--ink-muted)]">
            Live multi-unit availability synced across channels · Transparent Resident (LKR) &amp;
            International (USD) rates · Instant {bootstrap.settings.pendingHoldHours}-hour hold.
          </p>
        </div>

        <BookingWizard
          settings={bootstrap.settings}
          rooms={rooms}
          mealPlans={pricingConfig.mealPlans}
          extras={pricingConfig.extras}
          bookingTermsMarkdown={bookingTermsMarkdown}
          initialParams={{
            room: sp.room,
            checkIn: sp.checkIn,
            checkOut: sp.checkOut,
            adults: Number(sp.adults || sp.guests) || 2,
            children: Number(sp.children) || 0,
            infants: Number(sp.infants) || 0,
          }}
        />

        {faqs.length > 0 && (
          <section className="grid gap-10 border-t border-[var(--border-subtle)] pt-14 lg:grid-cols-12">
            <div className="han-blur-stagger lg:col-span-4">
              <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">
                Booking Questions
              </p>
              <h2 className="han-word-reveal text-display-h2 mt-2">Good to know</h2>
            </div>
            <div className="lg:col-span-8">
              <FaqAccordion items={faqs} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
