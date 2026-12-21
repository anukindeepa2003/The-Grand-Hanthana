'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { SectionVisualEditor } from '@/components/admin/SectionVisualEditor';
import {
  AdminAttractionsManager,
  AdminExperiencesManager,
  AdminFaqsManager,
  AdminGalleryManager,
  AdminMediaLibraryManager,
  AdminTestimonialsManager,
} from '@/components/admin/CmsCollectionsManager';
import type { CmsPageData } from '@/lib/types';

type WebsiteTab =
  | 'pages'
  | 'gallery'
  | 'experiences'
  | 'attractions'
  | 'testimonials'
  | 'faqs'
  | 'media';

const TABS: Array<{ id: WebsiteTab; label: string }> = [
  { id: 'pages', label: 'Pages & Sections' },
  { id: 'gallery', label: 'Photo Gallery' },
  { id: 'experiences', label: 'Experiences' },
  { id: 'attractions', label: 'Kandy Landmarks' },
  { id: 'testimonials', label: 'Guest Reviews' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'media', label: 'Media Library' },
];

export default function AdminWebsiteCmsPage() {
  const [activeTab, setActiveTab] = useState<WebsiteTab>('pages');
  const [pages, setPages] = useState<CmsPageData[]>([]);
  const [activeSlug, setActiveSlug] = useState('home');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [seoSaved, setSeoSaved] = useState(false);

  const loadPages = useCallback(async () => {
    const res = await adminFetch<{ items: CmsPageData[] }>('/admin/pages');
    setPages(res.items ?? []);
  }, []);

  useEffect(() => {
    void loadPages().catch(() => undefined);
  }, [loadPages]);

  const activePage = pages.find((p) => p.slug === activeSlug) ?? pages[0];

  useEffect(() => {
    if (activePage) {
      setSeoTitle(activePage.metaTitle || '');
      setSeoDesc(activePage.metaDescription || '');
    }
  }, [activePage]);

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePage) return;
    await adminFetch(`/admin/pages/${activePage.slug}`, {
      method: 'PATCH',
      body: JSON.stringify({
        metaTitle: seoTitle.trim(),
        metaDescription: seoDesc.trim(),
      }),
    });
    setSeoSaved(true);
    setTimeout(() => setSeoSaved(false), 2000);
    await loadPages();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Website CMS</p>
        <h1 className="font-display text-3xl">Visual Website &amp; Content Editor</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Edit headlines, swap photos, manage your gallery, experiences, attractions, reviews, and FAQs — every save updates the live website immediately.
        </p>
      </div>

      {/* Top Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`min-h-[42px] rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === t.id
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)] hover:border-[var(--accent-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VISUAL PAGE SECTIONS + PAGE SEO */}
      {activeTab === 'pages' && (
        <div className="space-y-6">
          {/* Page Selector Pills */}
          <div className="flex flex-wrap gap-2">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setActiveSlug(p.slug)}
                className={`rounded-full px-4 py-2 text-xs font-semibold capitalize ${
                  activeSlug === p.slug
                    ? 'bg-[var(--accent-primary)] text-[var(--surface-canvas)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
                }`}
              >
                {p.slug.replace(/-/g, ' ')}
              </button>
            ))}
          </div>

          {activePage && (
            <div className="space-y-5">
              {/* Page SEO Meta Card */}
              <form
                onSubmit={handleSaveSeo}
                className="space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--ink-muted)] uppercase">
                    Google SEO — {activePage.slug.replace(/-/g, ' ')} page
                  </p>
                  <button
                    type="submit"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--surface-inverse)] px-4 py-1.5 text-xs font-semibold text-[var(--surface-canvas)]"
                  >
                    {seoSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                    {seoSaved ? 'SEO Saved!' : 'Save SEO'}
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-muted)]">Browser &amp; Google Title</span>
                    <input
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2 outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-muted)]">Search Description</span>
                    <input
                      value={seoDesc}
                      onChange={(e) => setSeoDesc(e.target.value)}
                      className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2 outline-none"
                    />
                  </label>
                </div>
              </form>

              {/* Visual Section Editors */}
              {activePage.sections.map((sec) => (
                <SectionVisualEditor
                  key={`${activePage.slug}:${sec.id}`}
                  pageSlug={activePage.slug}
                  sectionKey={sec.sectionKey}
                  initialContent={sec.contentJson}
                  initialVisible={sec.isVisible}
                  onSave={async (contentJson, isVisible) => {
                    await adminFetch(
                      `/admin/pages/${activePage.slug}/sections/${sec.sectionKey}`,
                      {
                        method: 'PUT',
                        body: JSON.stringify({ contentJson, isVisible }),
                      },
                    );
                    await loadPages();
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'gallery' && <AdminGalleryManager />}
      {activeTab === 'experiences' && <AdminExperiencesManager />}
      {activeTab === 'attractions' && <AdminAttractionsManager />}
      {activeTab === 'testimonials' && <AdminTestimonialsManager />}
      {activeTab === 'faqs' && <AdminFaqsManager />}
      {activeTab === 'media' && <AdminMediaLibraryManager />}
    </div>
  );
}
