'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { DEFAULT_THEME_TOKENS, type ThemeTokens } from '@hanthana/shared';
import { Check, Edit3, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { adminFetch, type AdminUser } from '@/lib/admin-api';
import { PortalModal } from '@/components/ui/PortalModal';
import type { PublicSiteSettings } from '@/lib/types';

interface FullAdminSettings extends PublicSiteSettings {
  maxActivePendingPerGuest?: number;
  includePendingInIcalExport?: boolean;
  icalPollIntervalMinutes?: number;
  otaFallbackFailureThreshold?: number;
  whatsappConfirmTemplate?: string;
  whatsappDeclineTemplate?: string;
  emailBookingReceivedSubject?: string;
  emailBookingReceivedBody?: string;
  emailBookingApprovedSubject?: string;
  emailBookingApprovedBody?: string;
  emailBookingDeclinedSubject?: string;
  emailBookingDeclinedBody?: string;
}

interface AdminUserRow extends AdminUser {
  isActive?: boolean;
  lastLoginAt?: string | null;
}

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  user?: { name: string; email: string } | null;
}

type SettingsTab = 'general' | 'pricing' | 'templates' | 'staff' | 'audit';

const THEME_LABELS: Array<[keyof ThemeTokens, string]> = [
  ['surfaceCanvas', 'Page Background (Mist)'],
  ['surfaceRaised', 'Card Background'],
  ['surfaceTint', 'Soft Sage Tint'],
  ['surfaceInverse', 'Deep Forest Dark'],
  ['accentPrimary', 'Primary Button / Accent'],
  ['accentPrimaryHover', 'Button Hover'],
  ['accentOnDark', 'Gold Accent on Dark'],
  ['inkMuted', 'Muted Body Text'],
];

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [settings, setSettings] = useState<FullAdminSettings | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Staff Add / Edit Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uRole, setURole] = useState<'SUPER_ADMIN' | 'STAFF'>('STAFF');
  const [uActive, setUActive] = useState(true);
  const [uError, setUError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [sRes, uRes, aRes] = await Promise.all([
      adminFetch<{ settings: FullAdminSettings }>('/admin/settings'),
      adminFetch<{ items: AdminUserRow[] }>('/admin/users'),
      adminFetch<{ items: AuditLogRow[] }>('/admin/audit-logs?limit=40').catch(() => ({
        items: [],
      })),
    ]);
    setSettings(sRes.settings);
    setUsers(uRes.items ?? []);
    setAuditLogs(aRes.items ?? []);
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
          tagline: settings.tagline,
          address: settings.address,
          elevationLabel: settings.elevationLabel,
          establishedYear: Number(settings.establishedYear) || 2024,
          phoneLandline: settings.phoneLandline,
          phoneMobile: settings.phoneMobile,
          whatsappNumber: settings.whatsappNumber,
          email: settings.email,
          googleMapsEmbedUrl: settings.googleMapsEmbedUrl,
          socialLinksJson: settings.socialLinksJson,
          checkInTime: settings.checkInTime,
          checkOutTime: settings.checkOutTime,
          sameDayCutoffHour: Number(settings.sameDayCutoffHour),
          minNights: Number(settings.minNights),
          maxNights: Number(settings.maxNights),
          pendingHoldHours: Number(settings.pendingHoldHours),
          maxActivePendingPerGuest: Number(settings.maxActivePendingPerGuest ?? 2),
          includePendingInIcalExport: Boolean(settings.includePendingInIcalExport ?? true),
          icalPollIntervalMinutes: Number(settings.icalPollIntervalMinutes ?? 10),
          usdToLkrRate: Number(settings.usdToLkrRate),
          residentServiceChargePct: Number(settings.residentServiceChargePct),
          internationalServiceChargePct: Number(settings.internationalServiceChargePct),
          freeChildMaxAge: Number(settings.freeChildMaxAge),
          childMealDiscountMaxAge: Number(settings.childMealDiscountMaxAge),
          childMealDiscountPct: Number(settings.childMealDiscountPct),
          extraChildBedRateUsd: Number(settings.extraChildBedRateUsd),
          extraChildBedRateLkr: Number(settings.extraChildBedRateLkr),
          directBookingEnabled: settings.directBookingEnabled,
          otaLinksAdminEnabled: settings.otaLinksAdminEnabled,
          otaFallbackEnabled: settings.otaFallbackEnabled,
          enableResidentTier: settings.enableResidentTier,
          whatsappConfirmTemplate: settings.whatsappConfirmTemplate,
          whatsappDeclineTemplate: settings.whatsappDeclineTemplate,
          whatsappGuestInquiryTemplate: settings.whatsappGuestInquiryTemplate,
          emailBookingReceivedSubject: settings.emailBookingReceivedSubject,
          emailBookingReceivedBody: settings.emailBookingReceivedBody,
          emailBookingApprovedSubject: settings.emailBookingApprovedSubject,
          emailBookingApprovedBody: settings.emailBookingApprovedBody,
          emailBookingDeclinedSubject: settings.emailBookingDeclinedSubject,
          emailBookingDeclinedBody: settings.emailBookingDeclinedBody,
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

  /* --- Staff CRUD --- */
  const openCreateUser = () => {
    setEditingUser(null);
    setUName('');
    setUEmail('');
    setUPassword('');
    setURole('STAFF');
    setUActive(true);
    setUError(null);
    setUserModalOpen(true);
  };

  const openEditUser = (u: AdminUserRow) => {
    setEditingUser(u);
    setUName(u.name);
    setUEmail(u.email);
    setUPassword('');
    setURole(u.role);
    setUActive(u.isActive ?? true);
    setUError(null);
    setUserModalOpen(true);
  };

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUError(null);
    try {
      if (editingUser) {
        await adminFetch(`/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: uName.trim(),
            role: uRole,
            isActive: uActive,
            ...(uPassword.trim() ? { password: uPassword } : {}),
          }),
        });
      } else {
        await adminFetch('/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            name: uName.trim(),
            email: uEmail.trim(),
            password: uPassword,
            role: uRole,
          }),
        });
      }
      setUserModalOpen(false);
      await load();
    } catch (err) {
      setUError(err instanceof Error ? err.message : 'Unable to save staff account');
    }
  };

  const deleteUser = async (u: AdminUserRow) => {
    if (!window.confirm(`Delete staff account "${u.name}" (${u.email})?`)) return;
    setError(null);
    try {
      await adminFetch(`/admin/users/${u.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account');
    }
  };

  if (!settings) {
    return <p className="text-sm text-[var(--ink-muted)]">Loading settings...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-[var(--accent-primary)]">Owner Console</p>
        <h1 className="font-display text-3xl">Global Settings, Branding, Templates &amp; Staff</h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
        {(
          [
            ['general', 'General & Booking'],
            ['pricing', 'Rates & Child Policy'],
            ['templates', 'Templates & Colors'],
            ['staff', `Staff (${users.length})`],
            ['audit', 'Audit Log'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[42px] rounded-full px-4 py-2 text-xs font-semibold ${
              tab === id
                ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[var(--ink-muted)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-[12px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
          {error}
        </p>
      )}

      {/* SETTINGS FORM TABS */}
      {(tab === 'general' || tab === 'pricing' || tab === 'templates') && (
        <form onSubmit={handleSave} className="space-y-6">
          {tab === 'general' && (
            <>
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
                  <span className="font-semibold">Tagline</span>
                  <input
                    value={settings.tagline}
                    onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-semibold">Full Street Address</span>
                  <input
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Elevation Label</span>
                  <input
                    value={settings.elevationLabel}
                    onChange={(e) => setSettings({ ...settings, elevationLabel: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Reservations Email</span>
                  <input
                    value={settings.email}
                    onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Landline Phone</span>
                  <input
                    value={settings.phoneLandline}
                    onChange={(e) => setSettings({ ...settings, phoneLandline: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Mobile / WhatsApp Number</span>
                  <input
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        whatsappNumber: e.target.value,
                        phoneMobile: e.target.value,
                      })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Check-In Time (HH:mm)</span>
                  <input
                    value={settings.checkInTime}
                    onChange={(e) => setSettings({ ...settings, checkInTime: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Check-Out Time (HH:mm)</span>
                  <input
                    value={settings.checkOutTime}
                    onChange={(e) => setSettings({ ...settings, checkOutTime: e.target.value })}
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Same-Day Booking Cutoff Hour (0–23)</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={settings.sameDayCutoffHour}
                    onChange={(e) =>
                      setSettings({ ...settings, sameDayCutoffHour: Number(e.target.value) })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Provisional Hold Duration (Hours)</span>
                  <input
                    type="number"
                    min={1}
                    value={settings.pendingHoldHours}
                    onChange={(e) =>
                      setSettings({ ...settings, pendingHoldHours: Number(e.target.value) })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Facebook URL</span>
                  <input
                    value={settings.socialLinksJson?.facebook ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinksJson: {
                          ...settings.socialLinksJson,
                          facebook: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Instagram URL</span>
                  <input
                    value={settings.socialLinksJson?.instagram ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinksJson: {
                          ...settings.socialLinksJson,
                          instagram: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-semibold">Booking.com Property Fallback URL</span>
                  <input
                    value={settings.socialLinksJson?.bookingComPropertyUrl ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinksJson: {
                          ...settings.socialLinksJson,
                          bookingComPropertyUrl: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-semibold">Google Maps Embed URL</span>
                  <input
                    value={settings.googleMapsEmbedUrl ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, googleMapsEmbedUrl: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">GA4 Measurement ID (Optional)</span>
                  <input
                    value={settings.ga4MeasurementId ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, ga4MeasurementId: e.target.value })
                    }
                    placeholder="G-XXXXXXXXXX"
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Google Search Console Token (Optional)</span>
                  <input
                    value={settings.gscVerificationToken ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, gscVerificationToken: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                  />
                </label>
              </section>
            </>
          )}

          {tab === 'pricing' && (
            <section className="grid gap-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold">USD → LKR Exchange Rate</span>
                <input
                  type="number"
                  value={settings.usdToLkrRate}
                  onChange={(e) =>
                    setSettings({ ...settings, usdToLkrRate: Number(e.target.value) })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">SL Resident Service Charge (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.residentServiceChargePct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      residentServiceChargePct: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">International Service Charge (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.internationalServiceChargePct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      internationalServiceChargePct: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Free Child Max Age (years)</span>
                <input
                  type="number"
                  value={settings.freeChildMaxAge}
                  onChange={(e) =>
                    setSettings({ ...settings, freeChildMaxAge: Number(e.target.value) })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Child Meal Discount Max Age (years)</span>
                <input
                  type="number"
                  value={settings.childMealDiscountMaxAge}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      childMealDiscountMaxAge: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Child Meal Discount (%)</span>
                <input
                  type="number"
                  value={settings.childMealDiscountPct}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      childMealDiscountPct: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Extra Child Bed Rate (USD)</span>
                <input
                  type="number"
                  value={settings.extraChildBedRateUsd}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      extraChildBedRateUsd: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Extra Child Bed Rate (LKR)</span>
                <input
                  type="number"
                  value={settings.extraChildBedRateLkr}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      extraChildBedRateLkr: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5"
                />
              </label>
            </section>
          )}

          {tab === 'templates' && (
            <div className="space-y-6">
              {/* Theme Color Pickers */}
              <section className="space-y-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl">Website Color Palette</h2>
                    <p className="text-[var(--ink-muted)]">
                      Customize the Hanthana Mist &amp; Tea-Canopy colors live across the entire site.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({ ...settings, themeTokensJson: { ...DEFAULT_THEME_TOKENS } })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset to Default
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {THEME_LABELS.map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3"
                    >
                      <div>
                        <p className="font-semibold">{label}</p>
                        <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                          {settings.themeTokensJson?.[key] ?? DEFAULT_THEME_TOKENS[key]}
                        </p>
                      </div>
                      <input
                        type="color"
                        value={settings.themeTokensJson?.[key] ?? DEFAULT_THEME_TOKENS[key]}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            themeTokensJson: {
                              ...DEFAULT_THEME_TOKENS,
                              ...settings.themeTokensJson,
                              [key]: e.target.value,
                            },
                          })
                        }
                        className="h-9 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* WhatsApp & Email Templates */}
              <section className="space-y-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs">
                <div>
                  <h2 className="font-display text-xl">WhatsApp &amp; Email Templates</h2>
                  <p className="text-[var(--ink-muted)]">
                    Available variables: <code>{'{{guestName}}'}</code>,{' '}
                    <code>{'{{bookingRef}}'}</code>, <code>{'{{checkInDate}}'}</code>,{' '}
                    <code>{'{{checkOutDate}}'}</code>, <code>{'{{nights}}'}</code>,{' '}
                    <code>{'{{totalFormatted}}'}</code>, <code>{'{{statusUrl}}'}</code>
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold">WhatsApp Approval Message</span>
                  <textarea
                    rows={3}
                    value={settings.whatsappConfirmTemplate ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsappConfirmTemplate: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold">WhatsApp Decline Message</span>
                  <textarea
                    rows={3}
                    value={settings.whatsappDeclineTemplate ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsappDeclineTemplate: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold">Guest WhatsApp Inquiry Prefill</span>
                  <textarea
                    rows={2}
                    value={settings.whatsappGuestInquiryTemplate ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsappGuestInquiryTemplate: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold">Booking Approved Email Subject</span>
                  <input
                    value={settings.emailBookingApprovedSubject ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, emailBookingApprovedSubject: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Booking Approved Email Body</span>
                  <textarea
                    rows={5}
                    value={settings.emailBookingApprovedBody ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, emailBookingApprovedBody: e.target.value })
                    }
                    className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 font-mono"
                  />
                </label>
              </section>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 py-3 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saved ? 'Saved & Published Live!' : saving ? 'Saving...' : 'Save Global Settings'}
          </button>
        </form>
      )}

      {/* STAFF & OWNER ACCOUNTS TAB */}
      {tab === 'staff' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--ink-muted)]">
              Create front-desk staff accounts (limited to bookings/CMS) or full owner accounts.
            </p>
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
            >
              <Plus className="h-4 w-4" /> Add Staff / Owner
            </button>
          </div>

          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {u.name}{' '}
                    {u.isActive === false && (
                      <span className="ml-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                        Disabled
                      </span>
                    )}
                  </p>
                  <p className="text-[var(--ink-muted)]">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold">
                    {u.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditUser(u)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 font-semibold"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteUser(u)}
                    className="rounded-full border border-[var(--status-unavailable)]/40 p-1.5 text-[var(--status-unavailable)]"
                    title="Delete account"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AUDIT LOG TAB */}
      {tab === 'audit' && (
        <section className="space-y-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Security log of recent staff and owner changes across bookings, pricing, rooms, and website CMS.
          </p>
          <div className="space-y-2">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
              >
                <div>
                  <span className="rounded bg-[var(--surface-tint)] px-2 py-0.5 font-mono text-[11px] font-semibold">
                    {log.action}
                  </span>{' '}
                  <span className="font-semibold">{log.entityType}</span>{' '}
                  <span className="text-[var(--ink-muted)]">
                    by {log.user?.name || log.user?.email || 'System'}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
            {auditLogs.length === 0 && (
              <p className="text-xs text-[var(--ink-muted)]">No audit events logged yet.</p>
            )}
          </div>
        </section>
      )}

      {/* Add / Edit Staff Modal */}
      <PortalModal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit Account — ${editingUser.name}` : 'Add Staff or Owner Account'}
      >
        <form onSubmit={saveUser} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Full Name *</span>
            <input
              required
              value={uName}
              onChange={(e) => setUName(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          {!editingUser && (
            <label className="block space-y-1">
              <span className="font-semibold">Login Email *</span>
              <input
                type="email"
                required
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
              />
            </label>
          )}
          <label className="block space-y-1">
            <span className="font-semibold">
              {editingUser ? 'Reset Password (leave blank to keep current)' : 'Password (min 8 chars) *'}
            </span>
            <input
              type="password"
              required={!editingUser}
              minLength={editingUser ? undefined : 8}
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Role</span>
            <select
              value={uRole}
              onChange={(e) => setURole(e.target.value as 'SUPER_ADMIN' | 'STAFF')}
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            >
              <option value="STAFF">STAFF (Bookings, Calendar, Website CMS, Enquiries)</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN (Full Owner Access)</option>
            </select>
          </label>
          {editingUser && (
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={uActive}
                onChange={(e) => setUActive(e.target.checked)}
                className="h-4 w-4"
              />
              Account Active (can log in)
            </label>
          )}
          {uError && <p className="text-[var(--status-unavailable)]">{uError}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            {editingUser ? 'Save Account Changes' : 'Create Account'}
          </button>
        </form>
      </PortalModal>
    </div>
  );
}
