'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import { useAdminUser } from '@/components/admin/AdminAuthProvider';
import { PortalModal } from '@/components/ui/PortalModal';

interface IcalFeedOverview {
  items: Array<{
    id: string;
    unitCode: string;
    displayName: string;
    category: { name: string };
    exportFeeds: Array<{
      id: string;
      channelLabel: string;
      exportToken: string;
      includeOtherOtaBlocks?: boolean;
    }>;
    importFeeds: Array<{
      id: string;
      channelName: string;
      label: string;
      feedUrl: string;
      isActive: boolean;
      lastSyncedAt: string | null;
      lastSyncStatus: string | null;
      consecutiveFailures: number;
    }>;
  }>;
}

interface IcalLogItem {
  id: string;
  trigger: string;
  status: string;
  eventsImported: number;
  conflictsDetected: number;
  errorMessage: string | null;
  startedAt: string;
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
  const [icalLogs, setIcalLogs] = useState<IcalLogItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add Import Feed form
  const [importUnitId, setImportUnitId] = useState('');
  const [importChannel, setImportChannel] = useState('BOOKING_COM');
  const [importUrl, setImportUrl] = useState('');

  // Add Export Feed Modal
  const [exportUnitId, setExportUnitId] = useState<string | null>(null);
  const [exportLabel, setExportLabel] = useState('Booking.com');
  const [exportHubMode, setExportHubMode] = useState(true);

  // View-Once API Key Modal
  const [newKeyName, setNewKeyName] = useState('');
  const [rawCreatedKey, setRawCreatedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [icalRes, logsRes] = await Promise.all([
      adminFetch<IcalFeedOverview>('/admin/ical/feeds'),
      adminFetch<{ items: IcalLogItem[] }>('/admin/ical/logs?limit=12').catch(() => ({
        items: [],
      })),
    ]);
    setIcalData(icalRes);
    setIcalLogs(logsRes.items ?? []);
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
    setError(null);
    try {
      const res = await adminFetch<{ feedsSynced?: number }>('/admin/ical/sync', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setSyncMsg(`Synced ${res.feedsSynced ?? 0} feed(s) cleanly.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddImportFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUnitId || !importUrl.trim()) return;
    setError(null);
    try {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect import feed');
    }
  };

  const toggleImportFeed = async (id: string, isActive: boolean) => {
    await adminFetch(`/admin/ical/import-feeds/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !isActive }),
    });
    await load();
  };

  const deleteImportFeed = async (id: string) => {
    if (!window.confirm('Disconnect and delete this iCal import feed?')) return;
    await adminFetch(`/admin/ical/import-feeds/${id}`, { method: 'DELETE' });
    await load();
  };

  const createExportFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportUnitId || !exportLabel.trim()) return;
    setError(null);
    try {
      await adminFetch('/admin/ical/export-feeds', {
        method: 'POST',
        body: JSON.stringify({
          roomUnitId: exportUnitId,
          channelLabel: exportLabel.trim(),
          includeOtherOtaBlocks: exportHubMode,
          isActive: true,
        }),
      });
      setExportUnitId(null);
      setExportLabel('Booking.com');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create export feed');
    }
  };

  const rotateExportFeed = async (id: string) => {
    if (!window.confirm('Rotate this secret .ics URL? The old URL will stop working immediately.')) return;
    await adminFetch(`/admin/ical/export-feeds/${id}/rotate`, { method: 'POST' });
    await load();
  };

  const deleteExportFeed = async (id: string) => {
    if (!window.confirm('Delete this iCal export link?')) return;
    await adminFetch(`/admin/ical/export-feeds/${id}`, { method: 'DELETE' });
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

  const regenerateApiKey = async (id: string) => {
    if (!window.confirm('Regenerate this API key? The previous secret will immediately stop working.')) return;
    const res = await adminFetch<{ rawKey: string }>(`/admin/integrations/api-keys/${id}/regenerate`, {
      method: 'POST',
    });
    setRawCreatedKey(res.rawKey);
    await load();
  };

  const revokeApiKey = async (id: string) => {
    if (!window.confirm('Permanently revoke this API key?')) return;
    await adminFetch(`/admin/integrations/api-keys/${id}/revoke`, { method: 'POST' });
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
      {error && (
        <p className="rounded-[12px] bg-[var(--status-unavailable)]/10 px-4 py-3 text-xs text-[var(--status-unavailable)]">
          {error}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {u.unitCode} — {u.category.name}
                </p>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setExportUnitId(u.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-1 text-[11px] font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Channel Export Link
                  </button>
                )}
              </div>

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
                      <span>
                        Export: <strong>{ef.channelLabel}</strong>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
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
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => void rotateExportFeed(ef.id)}
                              title="Rotate secret URL"
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 font-semibold"
                            >
                              <RotateCw className="h-3 w-3" /> Rotate
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteExportFeed(ef.id)}
                              title="Delete export link"
                              className="rounded-full border border-[var(--status-unavailable)]/40 p-1.5 text-[var(--status-unavailable)]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(u.importFeeds ?? []).length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                  {(u.importFeeds ?? []).map((imp) => (
                    <div
                      key={imp.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[var(--surface-tint)]/60 px-3 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p>
                          Import: <strong>{imp.channelName}</strong> ({imp.label}){' '}
                          {!imp.isActive && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                              Paused
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[10px] text-[var(--ink-muted)]">
                          {imp.feedUrl}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={
                            imp.lastSyncStatus === 'ERROR'
                              ? 'font-semibold text-[var(--status-unavailable)]'
                              : 'text-[var(--status-available)]'
                          }
                        >
                          {imp.lastSyncStatus ?? 'Pending'} · Fails: {imp.consecutiveFailures}
                        </span>
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => void toggleImportFeed(imp.id, imp.isActive)}
                              title={imp.isActive ? 'Pause sync' : 'Resume sync'}
                              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-1.5"
                            >
                              {imp.isActive ? (
                                <Pause className="h-3 w-3" />
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteImportFeed(imp.id)}
                              title="Disconnect feed"
                              className="rounded-full border border-[var(--status-unavailable)]/40 bg-[var(--surface-raised)] p-1.5 text-[var(--status-unavailable)]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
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

      {/* Recent iCal Sync Logs */}
      {icalLogs.length > 0 && (
        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
          <h2 className="font-display text-2xl">Recent iCal Sync History</h2>
          <div className="space-y-2">
            {icalLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3 text-xs"
              >
                <div>
                  <span className="font-semibold">{log.status}</span> · {log.trigger} ·{' '}
                  {log.eventsImported} event(s) · {log.conflictsDetected} conflict(s)
                  {log.errorMessage && (
                    <p className="text-[var(--status-unavailable)]">{log.errorMessage}</p>
                  )}
                </div>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {new Date(log.startedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Proposal Section 3.4: Channel-Manager-Ready API Keys (SUPER_ADMIN Only) */}
      {isOwner && (
        <section className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <div>
            <p className="text-eyebrow text-[var(--accent-primary)]">
              Channel-Manager-Ready Architecture
            </p>
            <h2 className="font-display text-2xl">External CM API Keys (/api/v1/cm/*)</h2>
          </div>

          <form onSubmit={handleCreateApiKey} className="flex flex-wrap gap-2">
            <input
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. SiteMinder Production)"
              className="flex-1 rounded-[10px] bg-[var(--surface-tint)] px-3.5 py-2.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--surface-canvas)]"
            >
              <KeyRound className="h-3.5 w-3.5" /> Generate API Key
            </button>
          </form>

          <div className="space-y-2">
            {apiKeys.map((k) => (
              <div
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-3.5 text-xs"
              >
                <div>
                  <span className="font-semibold">{k.name}</span>{' '}
                  <code className="rounded bg-[var(--surface-tint)] px-2 py-0.5 text-[11px]">
                    {k.keyPrefix}•••
                  </code>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--ink-muted)]">
                    {k.revokedAt ? 'Revoked' : 'Active'}
                  </span>
                  {!k.revokedAt && (
                    <>
                      <button
                        type="button"
                        onClick={() => void regenerateApiKey(k.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 font-semibold"
                      >
                        <RotateCw className="h-3 w-3" /> Regenerate
                      </button>
                      <button
                        type="button"
                        onClick={() => void revokeApiKey(k.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--status-unavailable)]/40 px-3 py-1 font-semibold text-[var(--status-unavailable)]"
                      >
                        <ShieldOff className="h-3 w-3" /> Revoke
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add Per-Channel Export Feed Modal */}
      <PortalModal
        open={Boolean(exportUnitId)}
        onClose={() => setExportUnitId(null)}
        title="Add Per-Channel iCal Export Link"
      >
        <form onSubmit={createExportFeed} className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Channel Label *</span>
            <input
              required
              value={exportLabel}
              onChange={(e) => setExportLabel(e.target.value)}
              placeholder="e.g. Booking.com or Airbnb"
              className="w-full rounded-[10px] bg-[var(--surface-tint)] px-3 py-2.5"
            />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={exportHubMode}
              onChange={(e) => setExportHubMode(e.target.checked)}
              className="h-4 w-4"
            />
            Hub Mode: include blocks from other connected OTAs to prevent double bookings
          </label>
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Create Export Link
          </button>
        </form>
      </PortalModal>

      <PortalModal
        open={Boolean(rawCreatedKey)}
        onClose={() => setRawCreatedKey(null)}
        title="Copy Your API Key Now (Shown Once)"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--ink-muted)]">
            For security, this secret key is hashed in PostgreSQL and cannot be retrieved again.
          </p>
          <code className="block rounded-[12px] bg-[var(--surface-tint)] p-3 font-mono text-xs break-all">
            {rawCreatedKey}
          </code>
          <button
            type="button"
            onClick={() => {
              if (rawCreatedKey) void navigator.clipboard?.writeText(rawCreatedKey);
              setRawCreatedKey(null);
            }}
            className="min-h-[46px] w-full rounded-full bg-[var(--surface-inverse)] px-6 py-2.5 text-sm font-semibold text-[var(--surface-canvas)]"
          >
            Copy Key &amp; Close
          </button>
        </div>
      </PortalModal>
    </div>
  );
}
