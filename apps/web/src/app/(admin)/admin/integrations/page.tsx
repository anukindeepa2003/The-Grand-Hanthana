'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, RefreshCw } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { PortalModal } from '@/components/ui/PortalModal';

interface IcalFeedOverview {
  items: Array<{
    id: string;
    unitCode: string;
    displayName: string;
    category: { name: string };
    exportFeeds: Array<{ id: string; channelLabel: string; exportToken: string }>;
    importFeeds: Array<{
      id: string;
      channelName: string;
      label: string;
      feedUrl: string;
      lastSyncedAt: string | null;
      lastSyncStatus: string | null;
      consecutiveFailures: number;
    }>;
  }>;
}

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export default function AdminIntegrationsPage() {
  const { user } = useAdminUser();
  const isOwner = user?.role === 'SUPER_ADMIN';

  const [icalData, setIcalData] = useState<IcalFeedOverview | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add Import Feed form
  const [importUnitId, setImportUnitId] = useState('');
  const [importChannel, setImportChannel] = useState('BOOKING_COM');
  const [importUrl, setImportUrl] = useState('');

  // View-Once API Key Modal
  const [newKeyName, setNewKeyName] = useState('');
  const [rawCreatedKey, setRawCreatedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const icalRes = await adminFetch<IcalFeedOverview>('/admin/ical/feeds');
    setIcalData(icalRes);
    if (!importUnitId && icalRes.items?.[0]) setImportUnitId(icalRes.items[0].id);
    if (isOwner) {
      const kRes = await adminFetch<{ items: ApiKeyItem[] }>('/admin/integrations/api-keys');
      setApiKeys(kRes.items ?? []);
    }
  }, [importUnitId, isOwner]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await adminFetch<{ feedsSynced?: number }>('/admin/ical/sync', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setSyncMsg(`Synced ${res.feedsSynced ?? 0} feed(s) cleanly.`);
      await load();
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddImportFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUnitId || !importUrl.trim()) return;
    await adminFetch('/admin/ical/import-feeds', {
      method: 'POST',
      body: JSON.stringify({
        roomUnitId: importUnitId,
        channelName: importChannel,
        label: `${importChannel} Feed`,
        feedUrl: importUrl.trim(),
      }),
    });
    setImportUrl('');
    await load();
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    const res = await adminFetch<{ rawKey: string }>('/admin/integrations/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name: newKeyName.trim(), scopes: ['cm:read'] }),
    });
    setNewKeyName('');
    setRawCreatedKey(res.rawKey);
    await load();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-eyebrow text-[var(--accent-primary)]">Channel Sync</p>
          <h1 className="font-display text-3xl">Two-Way iCal &amp; Channel Manager API</h1>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSyncNow()}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing...' : 'Sync All iCal Feeds Now'}
        </button>
      </div>

      {syncMsg && (
        <p className="rounded-[12px] bg-[var(--surface-tint)] px-4 py-3 text-xs font-semibold">
          {syncMsg}
        </p>
      )}

      {/* Per-Unit Hub iCal Feeds */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl">Two-Way iCal Feeds by Room Unit</h2>
        <div className="space-y-3">
          {(icalData?.items ?? []).map((u) => (
            <div
              key={u.id}
              className="space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-4 text-xs"
            >
              <p className="text-sm font-semibold">
                {u.unitCode} — {u.category.name}
              </p>
              <div className="space-y-1.5">
                {(u.exportFeeds ?? []).map((ef) => {
                  const url = `${
                    typeof window !== 'undefined' ? window.location.origin : ''
                  }/api/ical/export/${u.id}/${ef.exportToken}.ics`;
                  return (
                    <div
                      key={ef.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[var(--surface-canvas)] px-3 py-2"
                    >
                      <span>Export ({ef.channelLabel})</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(url);
                          setCopiedKey(ef.id);
                          setTimeout(() => setCopiedKey(null), 2000);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 font-semibold"
                      >
                        {copiedKey === ef.id ? (
                          <Check className="h-3.5 w-3.5 text-[var(--status-available)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedKey === ef.id ? 'Copied!' : 'Copy .ics Link'}
                      </button>
                    </div>
                  );
                })}
              </div>
              {(u.importFeeds ?? []).length > 0 && (
                <div className="space-y-1 border-t border-[var(--border-subtle)] pt-2">
                  {(u.importFeeds ?? []).map((imp) => (
                    <div key={imp.id} className="flex items-center justify-between text-[11px]">
                      <span>
                        Import: <strong>{imp.channelName}</strong> ({imp.label})
                      </span>
                      <span
                        className={
                          imp.lastSyncStatus === 'ERROR'
                            ? 'font-semibold text-[var(--status-unavailable)]'
                            : 'text-[var(--status-available)]'
                        }
                      >
                        {imp.lastSyncStatus ?? 'Pending'} · Fails: {imp.consecutiveFailures}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {isOwner && (
          <form
            onSubmit={handleAddImportFeed}
            className="grid gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-5 text-xs sm:grid-cols-12"
          >
            <select
              value={importUnitId}
              onChange={(e) => setImportUnitId(e.target.value)}
              className="rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 sm:col-span-3"
            >
              {(icalData?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitCode}
                </option>
              ))}
            </select>
            <select
              value={importChannel}
              onChange={(e) => setImportChannel(e.target.value)}
              className="rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5 sm:col-span-2"
            >
              <option value="BOOKING_COM">Booking.com</option>
              <option value="AIRBNB">Airbnb</option>
              <option value="EXPEDIA">Expedia</option>
              <option value="AGODA">Agoda</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              required
              type="url"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="https://admin.booking.com/.../calendar.ics"
              className="rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 sm:col-span-5"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full bg-[var(--surface-inverse)] px-4 py-2 font-semibold text-[var(--surface-canvas)] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" /> Connect
            </button>
          </form>
        )}
      </section>

      {/* Proposal Section 3.4: Channel-Manager-Ready API Keys (SUPER_ADMIN Only) */}
      {isOwner && (
        <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="font-display text-2xl">Channel-Manager-Ready API Keys</h2>
          </div>

          <form onSubmit={handleCreateApiKey} className="flex gap-2">
            <input
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Provider key label (e.g. Beds24 Production)"
              className="flex-1 rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-[var(--surface-inverse)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
            >
              Generate View-Once Key
            </button>
          </form>

          <div className="space-y-2">
            {apiKeys.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold">{k.name}</p>
                  <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                    Prefix: {k.keyPrefix}••••••••
                  </p>
                </div>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {k.revokedAt ? 'Revoked' : 'Active'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <PortalModal
        open={Boolean(rawCreatedKey)}
        onClose={() => setRawCreatedKey(null)}
        title="Copy Your API Key Now (Shown Once)"
      >
        <div className="space-y-4 text-sm">
          <p className="text-[var(--ink-muted)]">
            For security, this secret key will never be shown again. Store it safely in your
            channel manager configuration.
          </p>
          <code className="block break-all rounded-[12px] bg-[var(--surface-tint)] p-4 font-mono text-xs">
            {rawCreatedKey}
          </code>
          <button
            type="button"
            onClick={() => {
              if (rawCreatedKey) void navigator.clipboard?.writeText(rawCreatedKey);
            }}
            className="min-h-[44px] rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]"
          >
            Copy to Clipboard
          </button>
        </div>
      </PortalModal>
    </div>
  );
}
