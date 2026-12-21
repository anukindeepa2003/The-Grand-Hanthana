'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarRange, Edit3, Plus, Trash2 } from 'lucide-react';
import { addDays, getTodayInTimezone } from '@hanthana/shared';
import { adminFetch } from '@/lib/admin-api';
import { PortalModal } from '@/components/ui/PortalModal';
import { ImageSlotPicker } from '@/components/admin/MediaPickerModal';
import type { ExtraServiceDto, MealPlanDto } from '@/lib/types';

interface AdminMealPlan extends MealPlanDto {
  isActive?: boolean;
}

interface AdminExtra extends ExtraServiceDto {
  isActive?: boolean;
}

interface PromoItem {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED_USD' | 'FIXED_LKR';
  discountValue: number;
  applicableTier: 'BOTH' | 'RESIDENT' | 'INTERNATIONAL';
  validFrom: string;
  validTo: string;
  minNights: number | null;
  usedCount: number;
  maxUses: number | null;
  isActive: boolean;
}

interface RateOverrideItem {
  id: string;
  categoryId: string;
  name: string;
  startDate: string;
  endDate: string;
  tier: 'INTERNATIONAL' | 'RESIDENT';
  nightlyRate: number;
  extraGuestRate: number | null;
  minNights: number | null;
  priority: number;
  isActive: boolean;
  category?: { id: string; name: string; slug: string };
}

interface RoomOption {
  id: string;
  name: string;
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export default function AdminPricingPage() {
  const today = getTodayInTimezone('Asia/Colombo').date;

  const [mealPlans, setMealPlans] = useState<AdminMealPlan[]>([]);
  const [extras, setExtras] = useState<AdminExtra[]>([]);
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [overrides, setOverrides] = useState<RateOverrideItem[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Meal Plan Modal
  const [mpOpen, setMpOpen] = useState(false);
  const [editingMp, setEditingMp] = useState<AdminMealPlan | null>(null);
  const [mpCode, setMpCode] = useState<'RO' | 'BB' | 'HB' | 'FB'>('BB');
  const [mpName, setMpName] = useState('');
  const [mpDesc, setMpDesc] = useState('');
  const [mpTier, setMpTier] = useState<'BOTH' | 'RESIDENT' | 'INTERNATIONAL'>('BOTH');
  const [mpUsd, setMpUsd] = useState(10);
  const [mpLkr, setMpLkr] = useState(2500);
  const [mpChildPct, setMpChildPct] = useState(50);
  const [mpActive, setMpActive] = useState(true);

  // Extra Modal
  const [exOpen, setExOpen] = useState(false);
  const [editingEx, setEditingEx] = useState<AdminExtra | null>(null);
  const [exName, setExName] = useState('');
  const [exSlug, setExSlug] = useState('');
  const [exCat, setExCat] = useState<'ACTIVITY' | 'TRANSPORT' | 'ROOM_EXTRA'>('ACTIVITY');
  const [exMode, setExMode] = useState<'PER_STAY' | 'PER_NIGHT' | 'PER_GUEST' | 'PER_GUEST_PER_NIGHT'>('PER_STAY');
  const [exDesc, setExDesc] = useState('');
  const [exUsd, setExUsd] = useState(20);
  const [exLkr, setExLkr] = useState(5000);
  const [exReturn, setExReturn] = useState(false);
  const [exNotes, setExNotes] = useState(false);
  const [exSvc, setExSvc] = useState(false);
  const [exActive, setExActive] = useState(true);
  const [exImageId, setExImageId] = useState<string | null>(null);
  const [exImageUrl, setExImageUrl] = useState<string>('');

  // Promo Modal
  const [prOpen, setPrOpen] = useState(false);
  const [editingPr, setEditingPr] = useState<PromoItem | null>(null);
  const [prCode, setPrCode] = useState('');
  const [prDesc, setPrDesc] = useState('');
  const [prType, setPrType] = useState<'PERCENT' | 'FIXED_USD' | 'FIXED_LKR'>('PERCENT');
  const [prValue, setPrValue] = useState(10);
  const [prTier, setPrTier] = useState<'BOTH' | 'RESIDENT' | 'INTERNATIONAL'>('BOTH');
  const [prFrom, setPrFrom] = useState(today);
  const [prTo, setPrTo] = useState(addDays(today, 180));
  const [prMinNights, setPrMinNights] = useState('');
  const [prMaxUses, setPrMaxUses] = useState('');
  const [prActive, setPrActive] = useState(true);

  // Rate Override Modal
  const [ovOpen, setOvOpen] = useState(false);
  const [editingOv, setEditingOv] = useState<RateOverrideItem | null>(null);
  const [ovCatId, setOvCatId] = useState('');
  const [ovName, setOvName] = useState('');
  const [ovStart, setOvStart] = useState(today);
  const [ovEnd, setOvEnd] = useState(addDays(today, 7));
  const [ovTier, setOvTier] = useState<'INTERNATIONAL' | 'RESIDENT'>('INTERNATIONAL');
  const [ovRate, setOvRate] = useState(150);
  const [ovExtraRate, setOvExtraRate] = useState('');
  const [ovMinNights, setOvMinNights] = useState('');
  const [ovActive, setOvActive] = useState(true);

  const load = useCallback(async () => {
    const [mp, ex, pr, ov, rm] = await Promise.all([
      adminFetch<{ items: AdminMealPlan[] }>('/admin/meal-plans'),
      adminFetch<{ items: AdminExtra[] }>('/admin/extras'),
      adminFetch<{ items: PromoItem[] }>('/admin/promo-codes'),
      adminFetch<{ items: RateOverrideItem[] }>('/admin/rate-overrides'),
      adminFetch<{ items: RoomOption[] }>('/admin/rooms'),
    ]);
    setMealPlans(mp.items ?? []);
    setExtras(ex.items ?? []);
    setPromos(pr.items ?? []);
    setOverrides(ov.items ?? []);
    setRooms(rm.items ?? []);
    if (!ovCatId && rm.items?.[0]) setOvCatId(rm.items[0].id);
  }, [ovCatId]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  /* --- Meal Plan Handlers --- */
  const openEditMp = (mp: AdminMealPlan) => {
    setEditingMp(mp);
    setMpCode(mp.code);
    setMpName(mp.name);
    setMpDesc(mp.description);
    setMpTier(mp.applicableTier);
    setMpUsd(mp.pricePerAdultPerNightUsd);
    setMpLkr(mp.pricePerAdultPerNightLkr);
    setMpChildPct(mp.childDiscountPct);
    setMpActive(mp.isActive ?? true);
    setMpOpen(true);
  };

  const openCreateMp = () => {
    setEditingMp(null);
    setMpCode('BB');
    setMpName('');
    setMpDesc('');
    setMpTier('BOTH');
    setMpUsd(10);
    setMpLkr(2500);
    setMpChildPct(50);
    setMpActive(true);
    setMpOpen(true);
  };

  const saveMp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        code: mpCode,
        name: mpName.trim(),
        description: mpDesc.trim(),
        applicableTier: mpTier,
        pricePerAdultPerNightUsd: Number(mpUsd),
        pricePerAdultPerNightLkr: Number(mpLkr),
        childDiscountPct: Number(mpChildPct),
        isActive: mpActive,
      };
      if (editingMp) {
        await adminFetch(`/admin/meal-plans/${editingMp.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/meal-plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setMpOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save meal plan');
    }
  };

  const deleteMp = async (mp: AdminMealPlan) => {
    if (!window.confirm(`Delete meal plan ${mp.code} (${mp.name})?`)) return;
    await adminFetch(`/admin/meal-plans/${mp.id}`, { method: 'DELETE' });
    await load();
  };

  /* --- Extras Handlers --- */
  const openCreateEx = () => {
    setEditingEx(null);
    setExName('');
    setExSlug('');
    setExCat('ACTIVITY');
    setExMode('PER_STAY');
    setExDesc('');
    setExUsd(20);
    setExLkr(5000);
    setExReturn(false);
    setExNotes(false);
    setExSvc(false);
    setExActive(true);
    setExImageId(null);
    setExImageUrl('');
    setExOpen(true);
  };

  const openEditEx = (ex: AdminExtra) => {
    setEditingEx(ex);
    setExName(ex.name);
    setExSlug(ex.slug);
    setExCat(ex.category);
    setExMode(ex.pricingMode);
    setExDesc(ex.description);
    setExUsd(ex.priceUsd);
    setExLkr(ex.priceLkr);
    setExReturn(ex.supportsReturnOption);
    setExNotes(ex.requiresNotes);
    setExSvc(ex.applyServiceCharge);
    setExActive(ex.isActive ?? true);
    setExImageId(ex.image?.id ?? null);
    setExImageUrl(ex.image?.storagePath ?? '');
    setExOpen(true);
  };

  const saveEx = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        slug: exSlug.trim() || slugify(exName),
        name: exName.trim(),
        category: exCat,
        description: exDesc.trim(),
        pricingMode: exMode,
        priceUsd: Number(exUsd),
        priceLkr: Number(exLkr),
        supportsReturnOption: exReturn,
        requiresNotes: exNotes,
        applyServiceCharge: exSvc,
        imageId: exImageId || null,
        isActive: exActive,
      };
      if (editingEx) {
        await adminFetch(`/admin/extras/${editingEx.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/extras', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setExOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save extra service');
    }
  };

  const deleteEx = async (ex: AdminExtra) => {
    if (!window.confirm(`Delete extra "${ex.name}"?`)) return;
    await adminFetch(`/admin/extras/${ex.id}`, { method: 'DELETE' });
    await load();
  };

  /* --- Promo Handlers --- */
  const openCreatePr = () => {
    setEditingPr(null);
    setPrCode('');
    setPrDesc('Direct Booking Offer');
    setPrType('PERCENT');
    setPrValue(10);
    setPrTier('BOTH');
    setPrFrom(today);
    setPrTo(addDays(today, 180));
    setPrMinNights('');
    setPrMaxUses('');
    setPrActive(true);
    setPrOpen(true);
  };

  const openEditPr = (p: PromoItem) => {
    setEditingPr(p);
    setPrCode(p.code);
    setPrDesc(p.description || '');
    setPrType(p.discountType);
    setPrValue(p.discountValue);
    setPrTier(p.applicableTier);
    setPrFrom(p.validFrom.slice(0, 10));
    setPrTo(p.validTo.slice(0, 10));
    setPrMinNights(p.minNights ? String(p.minNights) : '');
    setPrMaxUses(p.maxUses ? String(p.maxUses) : '');
    setPrActive(p.isActive);
    setPrOpen(true);
  };

  const savePr = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        code: prCode.trim().toUpperCase(),
        description: prDesc.trim() || `${prValue} discount`,
        discountType: prType,
        discountValue: Number(prValue),
        applicableTier: prTier,
        validFrom: prFrom,
        validTo: prTo,
        minNights: prMinNights ? Number(prMinNights) : null,
        maxUses: prMaxUses ? Number(prMaxUses) : null,
        isActive: prActive,
      };
      if (editingPr) {
        await adminFetch(`/admin/promo-codes/${editingPr.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/promo-codes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setPrOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save promo code');
    }
  };

  const deletePr = async (p: PromoItem) => {
    if (!window.confirm(`Delete promo code "${p.code}"?`)) return;
    await adminFetch(`/admin/promo-codes/${p.id}`, { method: 'DELETE' });
    await load();
  };

  /* --- Seasonal Rate Override Handlers --- */
  const openCreateOv = () => {
    setEditingOv(null);
    setOvCatId(rooms[0]?.id ?? '');
    setOvName('');
    setOvStart(today);
    setOvEnd(addDays(today, 10));
    setOvTier('INTERNATIONAL');
    setOvRate(150);
    setOvExtraRate('');
    setOvMinNights('');
    setOvActive(true);
    setOvOpen(true);
  };

  const openEditOv = (ov: RateOverrideItem) => {
    setEditingOv(ov);
    setOvCatId(ov.categoryId);
    setOvName(ov.name);
    setOvStart(ov.startDate.slice(0, 10));
    setOvEnd(ov.endDate.slice(0, 10));
    setOvTier(ov.tier);
    setOvRate(ov.nightlyRate);
    setOvExtraRate(ov.extraGuestRate != null ? String(ov.extraGuestRate) : '');
    setOvMinNights(ov.minNights != null ? String(ov.minNights) : '');
    setOvActive(ov.isActive);
    setOvOpen(true);
  };

  const saveOv = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        categoryId: ovCatId,
        name: ovName.trim(),
        startDate: ovStart,
        endDate: ovEnd,
        tier: ovTier,
        nightlyRate: Number(ovRate),
        extraGuestRate: ovExtraRate ? Number(ovExtraRate) : null,
        minNights: ovMinNights ? Number(ovMinNights) : null,
        isActive: ovActive,
      };
      if (editingOv) {
        await adminFetch(`/admin/rate-overrides/${editingOv.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/rate-overrides', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setOvOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save seasonal rate');
    }
  };

  const deleteOv = async (ov: RateOverrideItem) => {
    if (!window.confirm(`Delete seasonal rate "${ov.name}"?`)) return;
    await adminFetch(`/admin/rate-overrides/${ov.id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-9">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Owner Pricing</p>
        <h1 className="font-display text-3xl">
          Seasonal Rates, Meal Plans, Extras &amp; Promos
        </h1>
      </div>

      {error && (
        <p className="rounded-[12px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      {/* 1. SEASONAL / PEAK RATE OVERRIDES */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl">Seasonal &amp; Peak Rate Overrides</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Override standard room prices for Esala Perahera, December holidays, or weekends.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateOv}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            <CalendarRange className="h-3.5 w-3.5" /> Add Seasonal Rate
          </button>
        </div>

        {overrides.length === 0 ? (
          <p className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs text-[var(--ink-muted)]">
            No seasonal overrides yet — rooms currently use their standard base rates.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {overrides.map((ov) => (
              <div
                key={ov.id}
                className="flex items-start justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{ov.name}</span>
                    <span className="rounded-full bg-[var(--surface-tint)] px-2 py-0.5 text-[10px] font-semibold">
                      {ov.tier}
                    </span>
                    {!ov.isActive && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--ink-muted)]">
                    {ov.category?.name || rooms.find((r) => r.id === ov.categoryId)?.name} ·{' '}
                    {ov.startDate.slice(0, 10)} → {ov.endDate.slice(0, 10)}
                  </p>
                  <p className="font-bold text-[var(--surface-inverse)]">
                    {ov.tier === 'RESIDENT'
                      ? `LKR ${ov.nightlyRate.toLocaleString('en-US')}`
                      : `$${ov.nightlyRate.toLocaleString('en-US')}`}{' '}
                    / night
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditOv(ov)}
                    className="rounded-full border border-[var(--border-subtle)] p-2"
                    title="Edit seasonal rate"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteOv(ov)}
                    className="rounded-full border border-[var(--status-unavailable)]/40 p-2 text-[var(--status-unavailable)]"
                    title="Delete seasonal rate"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. MEAL PLANS */}
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Meal Plans</h2>
          <button
            type="button"
            onClick={openCreateMp}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-4 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Meal Plan
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {mealPlans.map((mp) => (
            <div
              key={mp.id}
              className="flex items-start justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <div>
                <p className="font-semibold">
                  {mp.code} — {mp.name}{' '}
                  {mp.isActive === false && (
                    <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                      Inactive
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[var(--ink-muted)]">
                  Intl: ${mp.pricePerAdultPerNightUsd}/adult · Resident: LKR{' '}
                  {mp.pricePerAdultPerNightLkr.toLocaleString('en-US')}/adult · Child discount:{' '}
                  {mp.childDiscountPct}%
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditMp(mp)}
                  className="rounded-full border border-[var(--border-subtle)] p-2"
                  title="Edit meal plan"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteMp(mp)}
                  className="rounded-full border border-[var(--status-unavailable)]/40 p-2 text-[var(--status-unavailable)]"
                  title="Delete meal plan"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. OPTIONAL EXTRAS & TRANSFERS */}
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Optional Extras &amp; Transfers</h2>
          <button
            type="button"
            onClick={openCreateEx}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--surface-inverse)] px-4 py-1.5 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Extra / Transfer
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {extras.map((ex) => (
            <div
              key={ex.id}
              className="flex items-start justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <div className="flex items-start gap-3">
                {ex.image?.storagePath && (
                  <img
                    src={ex.image.storagePath}
                    alt={ex.name}
                    className="h-12 w-16 shrink-0 rounded-[8px] object-cover"
                  />
                )}
                <div>
                  <p className="font-semibold">
                    {ex.name}{' '}
                    {ex.isActive === false && (
                      <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                        Inactive
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-[var(--ink-muted)]">
                    {ex.category.replace(/_/g, ' ')} · {ex.pricingMode.replace(/_/g, ' ')} · $
                    {ex.priceUsd} / LKR {ex.priceLkr.toLocaleString('en-US')}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditEx(ex)}
                  className="rounded-full border border-[var(--border-subtle)] p-2"
                  title="Edit extra"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteEx(ex)}
                  className="rounded-full border border-[var(--status-unavailable)]/40 p-2 text-[var(--status-unavailable)]"
                  title="Delete extra"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. PROMO CODES */}
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Promo Codes</h2>
          <button
            type="button"
            onClick={openCreatePr}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Promo Code
          </button>
        </div>

        <div className="space-y-2">
          {promos.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
            >
              <div>
                <span className="font-bold">{p.code}</span> ·{' '}
                {p.discountType === 'PERCENT'
                  ? `${p.discountValue}% off`
                  : p.discountType === 'FIXED_USD'
                    ? `$${p.discountValue} off`
                    : `LKR ${p.discountValue.toLocaleString('en-US')} off`}{' '}
                <span className="text-[var(--ink-muted)]">({p.applicableTier})</span>
                {!p.isActive && (
                  <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                    Disabled
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[var(--ink-muted)]">
                  Used {p.usedCount}
                  {p.maxUses ? `/${p.maxUses}` : ''} · {p.validFrom.slice(0, 10)} →{' '}
                  {p.validTo.slice(0, 10)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditPr(p)}
                  className="rounded-full border border-[var(--border-subtle)] p-1.5"
                  title="Edit promo"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deletePr(p)}
                  className="rounded-full border border-[var(--status-unavailable)]/40 p-1.5 text-[var(--status-unavailable)]"
                  title="Delete promo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          {promos.length === 0 && (
            <p className="text-xs text-[var(--ink-muted)]">No promo codes created yet.</p>
          )}
        </div>
      </section>

      {/* --- MODALS --- */}
      <PortalModal
        open={mpOpen}
        onClose={() => setMpOpen(false)}
        title={editingMp ? `Edit Meal Plan — ${editingMp.code}` : 'Add Meal Plan'}
      >
        <form onSubmit={saveMp} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold">Code</span>
              <select
                value={mpCode}
                onChange={(e) => setMpCode(e.target.value as 'RO' | 'BB' | 'HB' | 'FB')}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="RO">RO (Room Only)</option>
                <option value="BB">BB (Bed &amp; Breakfast)</option>
                <option value="HB">HB (Half Board)</option>
                <option value="FB">FB (Full Board)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Applicable Tier</span>
              <select
                value={mpTier}
                onChange={(e) =>
                  setMpTier(e.target.value as 'BOTH' | 'RESIDENT' | 'INTERNATIONAL')
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="BOTH">Both Tiers</option>
                <option value="INTERNATIONAL">International Only</option>
                <option value="RESIDENT">Resident Only</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Plan Name *</span>
            <input
              required
              value={mpName}
              onChange={(e) => setMpName(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Description *</span>
            <textarea
              required
              rows={2}
              value={mpDesc}
              onChange={(e) => setMpDesc(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold">USD / Adult</span>
              <input
                type="number"
                value={mpUsd}
                onChange={(e) => setMpUsd(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">LKR / Adult</span>
              <input
                type="number"
                value={mpLkr}
                onChange={(e) => setMpLkr(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Child Disc %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={mpChildPct}
                onChange={(e) => setMpChildPct(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={mpActive}
              onChange={(e) => setMpActive(e.target.checked)}
              className="h-4 w-4"
            />
            Active in Booking Engine
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Meal Plan
          </button>
        </form>
      </PortalModal>

      <PortalModal
        open={exOpen}
        onClose={() => setExOpen(false)}
        title={editingEx ? `Edit Extra — ${editingEx.name}` : 'Add Extra Service / Transfer'}
      >
        <form onSubmit={saveEx} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold">Service Name *</span>
              <input
                required
                value={exName}
                onChange={(e) => {
                  setExName(e.target.value);
                  if (!editingEx) setExSlug(slugify(e.target.value));
                }}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Slug *</span>
              <input
                required
                value={exSlug}
                onChange={(e) => setExSlug(slugify(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Category</span>
              <select
                value={exCat}
                onChange={(e) =>
                  setExCat(e.target.value as 'ACTIVITY' | 'TRANSPORT' | 'ROOM_EXTRA')
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="ACTIVITY">Activity / Tour</option>
                <option value="TRANSPORT">Airport / Station Transfer</option>
                <option value="ROOM_EXTRA">Room Extra (Bed, Decor)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Pricing Mode</span>
              <select
                value={exMode}
                onChange={(e) =>
                  setExMode(
                    e.target.value as
                      | 'PER_STAY'
                      | 'PER_NIGHT'
                      | 'PER_GUEST'
                      | 'PER_GUEST_PER_NIGHT',
                  )
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="PER_STAY">Per Stay</option>
                <option value="PER_NIGHT">Per Night</option>
                <option value="PER_GUEST">Per Guest</option>
                <option value="PER_GUEST_PER_NIGHT">Per Guest / Night</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Price (USD)</span>
              <input
                type="number"
                value={exUsd}
                onChange={(e) => setExUsd(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Price (LKR)</span>
              <input
                type="number"
                value={exLkr}
                onChange={(e) => setExLkr(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Description *</span>
            <textarea
              required
              rows={2}
              value={exDesc}
              onChange={(e) => setExDesc(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <ImageSlotPicker
            label="Extra Photo (Optional — shown in Booking Step 3)"
            imageUrl={exImageUrl}
            imageAlt={exName || 'Extra service'}
            onChange={(asset) => {
              setExImageId(asset.id);
              setExImageUrl(asset.url);
            }}
            onClear={() => {
              setExImageId(null);
              setExImageUrl('');
            }}
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={exReturn}
                onChange={(e) => setExReturn(e.target.checked)}
                className="h-4 w-4"
              />
              Supports Round-Trip option
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={exNotes}
                onChange={(e) => setExNotes(e.target.checked)}
                className="h-4 w-4"
              />
              Ask guest for flight/notes
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={exSvc}
                onChange={(e) => setExSvc(e.target.checked)}
                className="h-4 w-4"
              />
              Apply Service Charge
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={exActive}
                onChange={(e) => setExActive(e.target.checked)}
                className="h-4 w-4"
              />
              Active in Booking Step 3
            </label>
          </div>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Extra Service
          </button>
        </form>
      </PortalModal>

      <PortalModal
        open={prOpen}
        onClose={() => setPrOpen(false)}
        title={editingPr ? `Edit Promo — ${editingPr.code}` : 'Create Promo Code'}
      >
        <form onSubmit={savePr} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold">Promo Code *</span>
              <input
                required
                value={prCode}
                onChange={(e) => setPrCode(e.target.value.toUpperCase())}
                placeholder="DIRECT10"
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 uppercase"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Discount Type</span>
              <select
                value={prType}
                onChange={(e) =>
                  setPrType(e.target.value as 'PERCENT' | 'FIXED_USD' | 'FIXED_LKR')
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FIXED_USD">Fixed USD ($)</option>
                <option value="FIXED_LKR">Fixed LKR</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Discount Value *</span>
              <input
                type="number"
                required
                min={1}
                value={prValue}
                onChange={(e) => setPrValue(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Applicable Tier</span>
              <select
                value={prTier}
                onChange={(e) =>
                  setPrTier(e.target.value as 'BOTH' | 'RESIDENT' | 'INTERNATIONAL')
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="BOTH">Both Tiers</option>
                <option value="INTERNATIONAL">International Only</option>
                <option value="RESIDENT">Resident Only</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Valid From *</span>
              <input
                type="date"
                required
                value={prFrom}
                onChange={(e) => setPrFrom(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Valid To *</span>
              <input
                type="date"
                required
                value={prTo}
                onChange={(e) => setPrTo(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Min Nights (Optional)</span>
              <input
                type="number"
                min={1}
                value={prMinNights}
                onChange={(e) => setPrMinNights(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Max Uses (Optional)</span>
              <input
                type="number"
                min={1}
                value={prMaxUses}
                onChange={(e) => setPrMaxUses(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Description</span>
            <input
              value={prDesc}
              onChange={(e) => setPrDesc(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={prActive}
              onChange={(e) => setPrActive(e.target.checked)}
              className="h-4 w-4"
            />
            Promo Code Active
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Promo Code
          </button>
        </form>
      </PortalModal>

      <PortalModal
        open={ovOpen}
        onClose={() => setOvOpen(false)}
        title={editingOv ? `Edit Seasonal Rate — ${editingOv.name}` : 'Add Seasonal / Peak Rate'}
      >
        <form onSubmit={saveOv} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Room Category *</span>
            <select
              required
              value={ovCatId}
              onChange={(e) => setOvCatId(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Season / Event Name *</span>
            <input
              required
              value={ovName}
              onChange={(e) => setOvName(e.target.value)}
              placeholder="e.g. Esala Perahera Peak"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold">Start Date *</span>
              <input
                type="date"
                required
                value={ovStart}
                onChange={(e) => setOvStart(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">End Date *</span>
              <input
                type="date"
                required
                value={ovEnd}
                onChange={(e) => setOvEnd(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Rate Tier</span>
              <select
                value={ovTier}
                onChange={(e) =>
                  setOvTier(e.target.value as 'INTERNATIONAL' | 'RESIDENT')
                }
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              >
                <option value="INTERNATIONAL">International (USD)</option>
                <option value="RESIDENT">SL Resident (LKR)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">
                Nightly Rate ({ovTier === 'RESIDENT' ? 'LKR' : 'USD'}) *
              </span>
              <input
                type="number"
                required
                value={ovRate}
                onChange={(e) => setOvRate(Number(e.target.value))}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Extra Guest Rate (Opt.)</span>
              <input
                type="number"
                value={ovExtraRate}
                onChange={(e) => setOvExtraRate(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Min Nights (Opt.)</span>
              <input
                type="number"
                min={1}
                value={ovMinNights}
                onChange={(e) => setOvMinNights(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={ovActive}
              onChange={(e) => setOvActive(e.target.checked)}
              className="h-4 w-4"
            />
            Override Active
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Save Seasonal Rate
          </button>
        </form>
      </PortalModal>
    </div>
  );
}
