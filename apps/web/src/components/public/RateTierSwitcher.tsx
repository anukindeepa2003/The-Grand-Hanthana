'use client';

import React from 'react';
import { useCurrency } from '@/lib/currency-context';

export function RateTierSwitcher({ compact = false }: { compact?: boolean }) {
  const { tier, setTier, enableResidentTier } = useCurrency();

  if (!enableResidentTier) return null;

  return (
    <div
      className={`inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-raised)] p-0.5 text-xs ${
        compact ? '' : 'shadow-xs'
      }`}
      role="group"
      aria-label="Rate tier currency switcher"
    >
      <button
        type="button"
        onClick={() => setTier('INTERNATIONAL')}
        className={`rounded-full px-3 py-1 font-medium transition ${
          tier === 'INTERNATIONAL'
            ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
            : 'text-[var(--ink-muted)] hover:text-[var(--surface-inverse)]'
        }`}
      >
        USD
      </button>
      <button
        type="button"
        onClick={() => setTier('RESIDENT')}
        className={`rounded-full px-3 py-1 font-medium transition ${
          tier === 'RESIDENT'
            ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
            : 'text-[var(--ink-muted)] hover:text-[var(--surface-inverse)]'
        }`}
      >
        LKR (SL)
      </button>
    </div>
  );
}
