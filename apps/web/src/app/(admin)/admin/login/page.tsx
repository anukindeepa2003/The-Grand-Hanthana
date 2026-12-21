'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await adminFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--surface-inverse)] p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-[24px] bg-[var(--surface-canvas)] p-8 shadow-2xl"
      >
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-tint)] text-[var(--accent-primary)]">
            <Lock className="h-5 w-5" />
          </span>
          <p className="text-eyebrow mt-4 text-[var(--accent-primary)]">The Grand Hanthana</p>
          <h1 className="font-display mt-1 text-3xl">Staff &amp; Owner Portal</h1>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Email
          </span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-[12px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Password
          </span>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-[12px] bg-[var(--surface-tint)] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
          />
        </label>

        {error && (
          <p className="rounded-[10px] bg-[var(--status-unavailable)]/10 p-3 text-xs text-[var(--status-unavailable)]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="min-h-[50px] w-full rounded-full bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--surface-canvas)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
