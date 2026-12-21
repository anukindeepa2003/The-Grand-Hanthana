'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { buildWhatsAppUrl } from '@hanthana/shared';
import { MessageCircle, Search } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { PortalModal } from '@/components/ui/PortalModal';

interface GuestItem {
  id: string;
  fullName: string;
  email: string;
  countryCode: string;
  whatsappNumber: string;
  _count?: { bookings: number };
}

interface GuestDetail extends GuestItem {
  bookings?: Array<{
    id: string;
    bookingRef: string;
    status: string;
    checkInDate: string;
    checkOutDate: string;
    nights: number;
    displayCurrency: string;
    totalAmount: number;
  }>;
}

export default function AdminGuestsPage() {
  const [items, setItems] = useState<GuestItem[]>([]);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<GuestDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = useCallback(async () => {
    const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    const res = await adminFetch<{ items: GuestItem[] }>(`/admin/guests${query}`);
    setItems(res.items ?? []);
  }, [q]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const openGuest = async (g: GuestItem) => {
    setSelected(g);
    setLoadingDetail(true);
    try {
      const res = await adminFetch<{ guest?: GuestDetail } & GuestDetail>(`/admin/guests/${g.id}`);
      setSelected(res.guest ?? res);
    } catch {
      // keep summary
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Directory</p>
        <h1 className="font-display text-3xl">Guests</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Tap any guest to view their full stay history or open a direct WhatsApp chat.
        </p>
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
          <button
            key={g.id}
            type="button"
            onClick={() => void openGuest(g)}
            className="flex items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-left text-xs transition hover:border-[var(--accent-primary)]"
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
          </button>
        ))}
        {items.length === 0 && (
          <p className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-8 text-center text-sm text-[var(--ink-muted)] md:col-span-2">
            No guests recorded yet.
          </p>
        )}
      </div>

      <PortalModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.fullName : 'Guest Profile'}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--surface-canvas)] p-3.5">
              <div>
                <p className="font-semibold">{selected.email}</p>
                <p className="text-[var(--ink-muted)]">
                  {selected.whatsappNumber} · Country: {selected.countryCode}
                </p>
              </div>
              {selected.whatsappNumber && (
                <a
                  href={buildWhatsAppUrl(
                    selected.whatsappNumber,
                    `Ayubowan ${selected.fullName}! Warm greetings from The Grand Hanthana.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-1.5 font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Guest
                </a>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-[var(--ink-muted)] uppercase">Stay History</p>
              {loadingDetail ? (
                <p className="text-[var(--ink-muted)]">Loading stays...</p>
              ) : (selected.bookings ?? []).length === 0 ? (
                <p className="text-[var(--ink-muted)]">No stays found for this guest.</p>
              ) : (
                (selected.bookings ?? []).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] p-3"
                  >
                    <div>
                      <p className="font-bold text-[var(--accent-primary)]">{b.bookingRef}</p>
                      <p className="text-[var(--ink-muted)]">
                        {b.checkInDate.slice(0, 10)} → {b.checkOutDate.slice(0, 10)} ({b.nights}n)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-[10px] font-semibold">
                        {b.status}
                      </span>
                      <p className="mt-1 font-semibold">
                        {b.displayCurrency === 'LKR'
                          ? `LKR ${Math.round(Number(b.totalAmount)).toLocaleString('en-US')}`
                          : `$${Number(b.totalAmount).toLocaleString('en-US')}`}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </PortalModal>
    </div>
  );
}
