import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Clock, Tag } from 'lucide-react';
import { getBootstrap, getExperienceBySlug } from '@/lib/api';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [bootstrap, exp] = await Promise.all([getBootstrap(), getExperienceBySlug(slug)]);
  if (!exp) return { title: `Not Found | ${bootstrap.settings.propertyName}` };
  return {
    title: exp.metaTitle || `${exp.title} | ${bootstrap.settings.propertyName}`,
    description: exp.metaDescription || exp.summary,
  };
}

export default async function ExperienceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const exp = await getExperienceBySlug(slug);
  if (!exp) notFound();

  return (
    <div className="pt-28 pb-24">
      <div className="container-narrow space-y-10">
        <div className="han-image-reveal relative overflow-hidden rounded-[24px]">
          <img
            src={exp.heroImage?.storagePath || '/images/seed/experiences-hero.webp'}
            alt={exp.title}
            className="h-80 w-full object-cover sm:h-[440px]"
          />
          <Link
            href="/experiences"
            className="glass-header absolute top-5 left-5 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-wider text-[var(--surface-inverse)] uppercase"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Experiences
          </Link>
        </div>

        <div className="han-blur-stagger space-y-4">
          <p className="han-blur-item text-eyebrow text-[var(--accent-primary)]">{exp.category}</p>
          <h1 className="han-word-reveal text-display-h1">{exp.title}</h1>
          {exp.subtitle && (
            <p className="font-display text-2xl text-[var(--ink-muted)]">{exp.subtitle}</p>
          )}
          <div className="flex flex-wrap gap-4 pt-2 text-xs font-semibold text-[var(--ink-muted)]">
            {exp.durationLabel && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-tint)] px-3.5 py-1.5">
                <Clock className="h-3.5 w-3.5" /> {exp.durationLabel}
              </span>
            )}
            {exp.priceNote && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-tint)] px-3.5 py-1.5">
                <Tag className="h-3.5 w-3.5" /> {exp.priceNote}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-8 text-base leading-relaxed text-[var(--ink-muted)]">
          {exp.descriptionMarkdown.split('\n\n').map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 pt-4">
          <Link
            href="/book"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Include in Your Stay <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/contact" className="link-editorial">
            Ask our concierge
          </Link>
        </div>
      </div>
    </div>
  );
}
