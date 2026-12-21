'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { buildWhatsAppUrl } from '@hanthana/shared';
import { Mail, MessageCircle } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';

interface EnquiryItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: 'NEW' | 'REPLIED' | 'ARCHIVED';
  createdAt: string;
}

export default function AdminEnquiriesPage() {
  const [items, setItems] = useState<EnquiryItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'NEW' | 'REPLIED' | 'ARCHIVED'>('ALL');

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: EnquiryItem[] }>('/admin/enquiries');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const markStatus = async (id: string, status: 'NEW' | 'REPLIED' | 'ARCHIVED') => {
    await adminFetch(`/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const filtered = filter === 'ALL' ? items : items.filter((i) => i.status === filter);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Inbox</p>
        <h1 className="font-display text-3xl">Contact Enquiries</h1>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'NEW', 'REPLIED', 'ARCHIVED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-full px-4 py-2 text-xs font-semibold ${
              filter === st
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
            }`}
          >
            {st} ({st === 'ALL' ? items.length : items.filter((i) => i.status === st).length})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((item) => {
          const waHref = item.phone
            ? buildWhatsAppUrl(
                item.phone,
                `Ayubowan ${item.fullName}! Thank you for contacting The Grand Hanthana regarding "${item.subject || 'your stay enquiry'}".`,
              )
            : null;
          const mailHref = `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(
            `Re: ${item.subject || 'Your enquiry at The Grand Hanthana'}`,
          )}`;

          return (
            <div
              key={item.id}
              className="space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{item.fullName}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {item.email} {item.phone ? `· ${item.phone}` : ''} ·{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 text-[10px] font-semibold uppercase">
                  {item.status}
                </span>
              </div>
              {item.subject && <p className="text-xs font-semibold">{item.subject}</p>}
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{item.message}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Reply on WhatsApp
                  </a>
                )}
                <a
                  href={mailHref}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-1.5 text-xs font-semibold"
                >
                  <Mail className="h-3.5 w-3.5" /> Reply via Email
                </a>
                {item.status !== 'REPLIED' && (
                  <button
                    type="button"
                    onClick={() => void markStatus(item.id, 'REPLIED')}
                    className="min-h-[38px] rounded-full bg-[var(--status-available)] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Replied
                  </button>
                )}
                {item.status !== 'ARCHIVED' && (
                  <button
                    type="button"
                    onClick={() => void markStatus(item.id, 'ARCHIVED')}
                    className="min-h-[38px] rounded-full border border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center text-sm text-[var(--ink-muted)]">
            No enquiries in this tab.
          </p>
        )}
      </div>
    </div>
  );
}
