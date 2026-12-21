import React from 'react';
import type { Metadata } from 'next';
import { getBootstrap, getCmsPage, resolveSection } from '@/lib/api';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([
    getBootstrap(),
    getCmsPage('terms-and-conditions'),
  ]);
  return {
    title: page?.metaTitle || `Terms & Conditions | ${bootstrap.settings.propertyName}`,
    description:
      page?.metaDescription || `Stay policies and terms for ${bootstrap.settings.propertyName}.`,
  };
}

export default async function TermsAndConditionsPage() {
  const [bootstrap, page] = await Promise.all([
    getBootstrap(),
    getCmsPage('terms-and-conditions'),
  ]);
  const { settings } = bootstrap;
  const legal = resolveSection<{ title?: string; updatedLabel?: string; bodyMarkdown?: string }>(
    page,
    'legal_body',
  );

  const paragraphs = (
    legal?.bodyMarkdown ||
    `Check-in is from ${settings.checkInTime} onwards and check-out is by ${settings.checkOutTime} (${settings.timezone}).\n\nDirect website reservations begin as a complimentary ${settings.pendingHoldHours}-hour provisional hold ($0 charged online). Our reservations team will review your request and confirm via email and WhatsApp.\n\nFree cancellation is available up to 48 hours prior to arrival. Cancellations within 48 hours incur a one-night charge; no-shows are charged the full stay amount.\n\nChildren aged 0–${settings.freeChildMaxAge} stay free using existing bedding. Extra beds for children aged ${settings.freeChildMaxAge + 1}–${settings.childMealDiscountMaxAge} are charged at $${settings.extraChildBedRateUsd}/night (or LKR ${settings.extraChildBedRateLkr.toLocaleString()} for Sri Lankan residents). Indoors are strictly non-smoking.`
  ).split('\n\n');

  return (
    <div className="pt-32 pb-24">
      <article className="container-narrow space-y-6">
        <p className="text-eyebrow text-[var(--accent-primary)]">House Policies</p>
        <h1 className="text-display-h1">{legal?.title || 'Terms & Conditions'}</h1>
        {legal?.updatedLabel && (
          <p className="text-xs text-[var(--ink-muted)]">{legal.updatedLabel}</p>
        )}
        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-8 text-base leading-relaxed text-[var(--ink-muted)]">
          {paragraphs.map((p, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
      </article>
    </div>
  );
}
