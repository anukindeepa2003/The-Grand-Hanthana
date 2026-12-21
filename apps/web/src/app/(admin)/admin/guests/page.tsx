'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';

interface GuestItem {
  id: string;
  fullName: string;
  email: string;
  countryCode: string;
  whatsappNumber: string;
  _count?: { bookings: number };
}

export default function AdminGuestsPage() {
  const [items, setItems] = useState<GuestItem[]>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    const res = await adminFetch<{ items: GuestItem[] }>(`/admin/guests${query}`);
    setItems(res.items ?? []);
  }, [q]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Directory</p>
        <h1 className="font-display text-3xl">Guests</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search guest name, email, or WhatsApp..."
          className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] py-2.5 pr-4 pl-10 text-xs outline-none"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((g) => (
          <div
            key={g.id}
            className="flex items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
          >
            <div>
              <p className="text-sm font-semibold">{g.fullName}</p>
              <p className="text-[var(--ink-muted)]">
                {g.email} · {g.whatsappNumber}
              </p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-1 font-semibold">
                {g.countryCode}
              </span>
              {g._count && (
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {g._count.bookings} stay(s)
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
