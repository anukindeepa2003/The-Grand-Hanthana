'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { adminFetch, type AdminUser } from '@/lib/admin-api';
import type { PublicSiteSettings } from '@/lib/types';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<PublicSiteSettings | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [sRes, uRes] = await Promise.all([
      adminFetch<{ settings: PublicSiteSettings }>('/admin/settings'),
      adminFetch<{ items: AdminUser[] }>('/admin/users'),
    ]);
    setSettings(sRes.settings);
    setUsers(uRes.items ?? []);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      await adminFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          propertyName: settings.propertyName,
          address: settings.address,
          phoneLandline: settings.phoneLandline,
          phoneMobile: settings.phoneMobile,
          whatsappNumber: settings.whatsappNumber,
          email: settings.email,
          checkInTime: settings.checkInTime,
          checkOutTime: settings.checkOutTime,
          sameDayCutoffHour: Number(settings.sameDayCutoffHour),
          pendingHoldHours: Number(settings.pendingHoldHours),
          usdToLkrRate: Number(settings.usdToLkrRate),
          residentServiceChargePct: Number(settings.residentServiceChargePct),
          internationalServiceChargePct: Number(settings.internationalServiceChargePct),
          directBookingEnabled: settings.directBookingEnabled,
          otaLinksAdminEnabled: settings.otaLinksAdminEnabled,
          otaFallbackEnabled: settings.otaFallbackEnabled,
          enableResidentTier: settings.enableResidentTier,
          ga4MeasurementId: settings.ga4MeasurementId || null,
          gscVerificationToken: settings.gscVerificationToken || null,
          themeTokensJson: settings.themeTokensJson,
        }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return <p className="text-sm text-[var(--ink-muted)]">Loading settings...</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Owner Console</p>
        <h1 className="font-display text-3xl">Global Settings, Toggles &amp; Staff</h1>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Master Toggles */}
        <section className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5">
          <h2 className="font-display text-xl">Booking &amp; OTA Controls</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ['directBookingEnabled', 'Enable Direct Booking on Our Website'],
                ['otaLinksAdminEnabled', 'Show Optional Booking.com User Toggle'],
                ['otaFallbackEnabled', 'Auto-Pause Unit on Repeated iCal Sync Errors'],
                ['enableResidentTier', 'Enable Separate Sri Lankan Resident (LKR) Rates'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex min-h-[48px] items-center justify-between gap-3 rounded-[12px] bg-[var(--surface-canvas)] px-4 py-3 text-xs font-semibold"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  className="h-5 w-5"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Identity & Operational Rules */}
        <section className="grid gap-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-semibold">Property Name</span>
            <input
              value={settings.propertyName}
              onChange={(e) => setSettings({ ...settings, propertyName: e.target.value })}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">WhatsApp Reservations Number</span>
            <input
              value={settings.whatsappNumber}
              onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">USD → LKR Exchange Rate</span>
            <input
              type="number"
              value={settings.usdToLkrRate}
              onChange={(e) => setSettings({ ...settings, usdToLkrRate: Number(e.target.value) })}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Provisional Hold Duration (Hours)</span>
            <input
              type="number"
              value={settings.pendingHoldHours}
              onChange={(e) =>
                setSettings({ ...settings, pendingHoldHours: Number(e.target.value) })
              }
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">GA4 Measurement ID (Optional)</span>
            <input
              value={settings.ga4MeasurementId ?? ''}
              onChange={(e) => setSettings({ ...settings, ga4MeasurementId: e.target.value })}
              placeholder="G-XXXXXXXXXX"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Google Search Console Token (Optional)</span>
            <input
              value={settings.gscVerificationToken ?? ''}
              onChange={(e) => setSettings({ ...settings, gscVerificationToken: e.target.value })}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
            />
          </label>
        </section>

        {error && <p className="text-xs text-[var(--status-unavailable)]">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
        >
          {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saved ? 'Saved & Published Live!' : saving ? 'Saving...' : 'Save Global Settings'}
        </button>
      </form>

      {/* Staff Accounts */}
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-2xl">Staff &amp; Owner Accounts</h2>
        <div className="space-y-2">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
            >
              <div>
                <p className="font-semibold">{u.name}</p>
                <p className="text-[var(--ink-muted)]">{u.email}</p>
              </div>
              <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold">
                {u.role}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
