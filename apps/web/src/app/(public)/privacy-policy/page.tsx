import React from 'react';
import type { Metadata } from 'next';
import { getBootstrap, getCmsPage, resolveSection } from '@/lib/api';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('privacy-policy')]);
  return {
    title: page?.metaTitle || `Privacy Policy | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || `Privacy Policy for ${bootstrap.settings.propertyName}.`,
  };
}

export default async function PrivacyPolicyPage() {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('privacy-policy')]);
  const legal = resolveSection<{ title?: string; updatedLabel?: string; bodyMarkdown?: string }>(
    page,
    'legal_body',
  );

  const paragraphs = (
    legal?.bodyMarkdown ||
    `${bootstrap.settings.propertyName} respects your privacy. Personal details submitted during direct booking inquiries (name, email, country of residence, WhatsApp number, and stay preferences) are used solely to confirm your reservation, coordinate arrival transfers, and communicate with you about your stay.\n\nWe do not sell guest contact details to third parties. Calendar availability exported to connected booking platforms via iCal contains only anonymized reservation dates and never exposes guest personal information.\n\nTo request access to or deletion of your personal reservation data, email ${bootstrap.settings.email}.`
  ).split('\n\n');

  return (
    <div className="pt-32 pb-24">
      <article className="container-narrow space-y-6">
        <p className="text-eyebrow text-[var(--accent-primary)]">Legal</p>
        <h1 className="text-display-h1">{legal?.title || 'Privacy Policy'}</h1>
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
