'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import type { ExtraServiceDto, MealPlanDto } from '@/lib/types';

interface PromoItem {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  validFrom: string;
  validTo: string;
  usedCount: number;
  maxUses: number | null;
  isActive: boolean;
}

export default function AdminPricingPage() {
  const [mealPlans, setMealPlans] = useState<MealPlanDto[]>([]);
  const [extras, setExtras] = useState<ExtraServiceDto[]>([]);
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPct, setNewPromoPct] = useState('10');

  const load = useCallback(async () => {
    const [mp, ex, pr] = await Promise.all([
      adminFetch<{ items: MealPlanDto[] }>('/admin/meal-plans'),
      adminFetch<{ items: ExtraServiceDto[] }>('/admin/extras'),
      adminFetch<{ items: PromoItem[] }>('/admin/promo-codes'),
    ]);
    setMealPlans(mp.items ?? []);
    setExtras(ex.items ?? []);
    setPromos(pr.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    await adminFetch('/admin/promo-codes', {
      method: 'POST',
      body: JSON.stringify({
        code: newPromoCode.trim().toUpperCase(),
        description: `${newPromoPct}% Direct Discount`,
        discountType: 'PERCENT',
        discountValue: Number(newPromoPct) || 10,
        applicableTier: 'BOTH',
        validFrom: '2026-01-01',
        validTo: '2027-12-31',
        isActive: true,
      }),
    });
    setNewPromoCode('');
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Owner Pricing</p>
        <h1 className="font-display text-3xl">Meal Plans, Extras &amp; Promo Codes</h1>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">Meal Plans</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {mealPlans.map((mp) => (
            <div
              key={mp.id}
              className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <p className="font-semibold">
                {mp.code} — {mp.name}
              </p>
              <p className="mt-1 text-[var(--ink-muted)]">
                Intl: ${mp.pricePerAdultPerNightUsd}/adult · Resident: LKR{' '}
                {mp.pricePerAdultPerNightLkr.toLocaleString('en-US')}/adult · Child discount:{' '}
                {mp.childDiscountPct}%
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">Optional Extras &amp; Transfers</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {extras.map((ex) => (
            <div
              key={ex.id}
              className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <p className="font-semibold">{ex.name}</p>
              <p className="mt-1 text-[var(--ink-muted)]">
                {ex.category} · {ex.pricingMode} · ${ex.priceUsd} / LKR{' '}
                {ex.priceLkr.toLocaleString('en-US')}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">Promo Codes</h2>
        <form onSubmit={createPromo} className="flex flex-wrap gap-2">
          <input
            value={newPromoCode}
            onChange={(e) => setNewPromoCode(e.target.value)}
            placeholder="NEW CODE (e.g. DIRECT10)"
            className="flex-1 rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs uppercase"
          />
          <input
            type="number"
            min={1}
            max={90}
            value={newPromoPct}
            onChange={(e) => setNewPromoPct(e.target.value)}
            className="w-24 rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 text-xs"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add % Promo
          </button>
        </form>

        <div className="space-y-2">
          {promos.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
            >
              <div>
                <span className="font-bold">{p.code}</span> · {p.discountValue} ({p.discountType})
              </div>
              <span className="text-[var(--ink-muted)]">
                Used {p.usedCount}
                {p.maxUses ? `/${p.maxUses}` : ''} · {p.validFrom} → {p.validTo}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
