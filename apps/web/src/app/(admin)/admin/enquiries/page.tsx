'use client';

import React, { useCallback, useEffect, useState } from 'react';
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

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: EnquiryItem[] }>('/admin/enquiries');
    setItems(res.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const markStatus = async (id: string, status: 'REPLIED' | 'ARCHIVED') => {
    await adminFetch(`/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Inbox</p>
        <h1 className="font-display text-3xl">Contact Enquiries</h1>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{item.fullName}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {item.email} {item.phone ? `· ${item.phone}` : ''}
                </p>
              </div>
              <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 text-[10px] font-semibold uppercase">
                {item.status}
              </span>
            </div>
            {item.subject && <p className="text-xs font-semibold">{item.subject}</p>}
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{item.message}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => void markStatus(item.id, 'REPLIED')}
                className="min-h-[38px] rounded-full bg-[var(--status-available)] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Mark Replied
              </button>
              <button
                type="button"
                onClick={() => void markStatus(item.id, 'ARCHIVED')}
                className="min-h-[38px] rounded-full border border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
              >
                Archive
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center text-sm text-[var(--ink-muted)]">
            No website enquiries yet.
          </p>
        )}
      </div>
    </div>
  );
}
