import React from 'react';
import type { Metadata } from 'next';
import { getBootstrap, getCmsPage, getRooms } from '@/lib/api';
import { RoomsStack } from '@/components/public/RoomsStack';
import { RateTierSwitcher } from '@/components/public/RateTierSwitcher';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([
    getBootstrap(),
    getCmsPage('accommodation'),
  ]);
  return {
    title: page?.metaTitle || `Accommodation | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function AccommodationPage() {
  const [bootstrap, rooms] = await Promise.all([getBootstrap(), getRooms()]);

  return (
    <div>
      {/* Dark Split Hero (Atheria /rooms/ signature) */}
      <section className="bg-[var(--surface-inverse)] pt-32 pb-20 text-[var(--surface-canvas)]">
        <div className="container-wide grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="han-blur-stagger space-y-5 lg:col-span-6">
            <p className="han-blur-item text-eyebrow text-[var(--accent-on-dark)]">Accommodation</p>
            <h1 className="han-word-reveal text-display-h1">
              Six mountain rooms,{' '}
              <span className="text-[var(--ink-inverse-muted)]">
                each with its own calm
              </span>
            </h1>
            <p className="han-blur-item max-w-lg text-base text-[var(--ink-inverse-muted)]">
              Explore our suites, doubles, and twin rooms in Hanthana. Switch between
              International (USD) and Sri Lankan Resident (LKR) rates anytime.
            </p>
            {bootstrap.settings.enableResidentTier && (
              <div className="han-blur-item pt-2">
                <RateTierSwitcher />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            <div className="han-image-reveal rounded-[16px]">
              <img
                src="/images/seed/rooms-hero.webp"
                alt="Suites at The Grand Hanthana"
                className="h-64 w-full rounded-[16px] object-cover sm:h-72"
              />
            </div>
            <div className="han-image-reveal translate-y-4 rounded-[16px]">
              <img
                src="/images/seed/room-2.webp"
                alt="Mountain view bedroom"
                className="h-64 w-full rounded-[16px] object-cover sm:h-72"
              />
            </div>
          </div>
        </div>
      </section>

      <RoomsStack
        rooms={rooms}
        eyebrow="The Collection"
        headlinePrimary="Choose your"
        headlineMuted="sanctuary"
        showAllLink={false}
      />
    </div>
  );
}
