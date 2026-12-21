import React from 'react';
import type { Metadata } from 'next';
import { buildWhatsAppUrl } from '@hanthana/shared';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getBootstrap, getCmsPage, getFaqs } from '@/lib/api';
import { ContactForm } from '@/components/public/ContactForm';
import { FaqAccordion } from '@/components/public/FaqAccordion';

export async function generateMetadata(): Promise<Metadata> {
  const [bootstrap, page] = await Promise.all([getBootstrap(), getCmsPage('contact')]);
  return {
    title: page?.metaTitle || `Location & Contact | ${bootstrap.settings.propertyName}`,
    description: page?.metaDescription || bootstrap.settings.defaultMetaDescription,
  };
}

export default async function ContactPage() {
  const [bootstrap, faqs] = await Promise.all([getBootstrap(), getFaqs('CONTACT')]);
  const { settings } = bootstrap;
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.propertyName}! I have a question about a stay.`,
  );

  return (
    <div className="pt-28 pb-24">
      <div className="container-wide space-y-16">
        {/* Atmospheric Contact Hero Card (Atheria /contact/ signature) */}
        <section
          className="grid gap-10 rounded-[28px] p-6 text-[var(--surface-canvas)] sm:p-10 lg:grid-cols-12 lg:p-14"
          style={{
            backgroundImage:
              'linear-gradient(rgba(27,43,34,0.72), rgba(27,43,34,0.88)), url(/images/seed/contact-hero.webp)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div className="han-blur-stagger space-y-6 lg:col-span-5">
            <span className="han-blur-item text-eyebrow inline-block rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[var(--accent-on-dark)]">
              Location &amp; Contact
            </span>
            <h1 className="han-word-reveal text-display-h1">
              Write to us,{' '}
              <span className="text-[var(--ink-inverse-muted)]">or call the house</span>
            </h1>

            <div className="space-y-4 pt-2 text-sm text-[var(--ink-inverse-muted)]">
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <span>{settings.address}</span>
              </p>
              <p className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <span>
                  {settings.phoneLandline} · {settings.phoneMobile}
                </span>
              </p>
              <p className="flex items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-[var(--accent-on-dark)]" />
                <span>{settings.email}</span>
              </p>
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 py-3 text-xs font-semibold tracking-wider text-[var(--surface-canvas)] uppercase transition hover:bg-[var(--accent-primary-hover)]"
            >
              <MessageCircle className="h-4 w-4" />
              Chat on WhatsApp
            </a>
          </div>

          <div className="text-[var(--surface-inverse)] lg:col-span-7">
            <ContactForm />
          </div>
        </section>

        {/* Interactive Google Map */}
        {settings.googleMapsEmbedUrl && (
          <section className="overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--surface-raised)]">
            <iframe
              title={`${settings.propertyName} Location Map`}
              src={settings.googleMapsEmbedUrl}
              className="h-80 w-full sm:h-[420px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </section>
        )}

        {faqs.length > 0 && (
          <section className="grid gap-10 lg:grid-cols-12">
            <div className="han-blur-stagger lg:col-span-4">
              <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">
                Before You Write
              </p>
              <h2 className="han-word-reveal text-display-h2 mt-2">Quick answers</h2>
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
