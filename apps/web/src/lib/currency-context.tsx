'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type RateTierMode = 'INTERNATIONAL' | 'RESIDENT';

interface CurrencyContextValue {
  tier: RateTierMode;
  setTier: (tier: RateTierMode) => void;
  enableResidentTier: boolean;
  usdToLkrRate: number;
  formatRoomRate: (usdAmount: number, lkrAmount: number) => {
    primary: string;
    secondary: string;
    currency: 'USD' | 'LKR';
  };
}

const STORAGE_KEY = 'gh_rate_tier';

const CurrencyContext = createContext<CurrencyContextValue>({
  tier: 'INTERNATIONAL',
  setTier: () => undefined,
  enableResidentTier: true,
  usdToLkrRate: 320,
  formatRoomRate: (usd, lkr) => ({
    primary: `$${usd.toLocaleString('en-US')}`,
    secondary: `LKR ${Math.round(lkr).toLocaleString('en-US')}`,
    currency: 'USD',
  }),
});

export function CurrencyProvider({
  children,
  enableResidentTier,
  usdToLkrRate,
}: {
  children: React.ReactNode;
  enableResidentTier: boolean;
  usdToLkrRate: number;
}) {
  const [tier, setTierState] = useState<RateTierMode>('INTERNATIONAL');

  useEffect(() => {
    if (!enableResidentTier) {
      setTierState('INTERNATIONAL');
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'RESIDENT' || saved === 'INTERNATIONAL') {
        setTierState(saved);
        return;
      }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz === 'Asia/Colombo') {
        setTierState('RESIDENT');
      }
    } catch {
      // ignore storage/tz failures
    }
  }, [enableResidentTier]);

  const setTier = (next: RateTierMode) => {
    const resolved = enableResidentTier ? next : 'INTERNATIONAL';
    setTierState(resolved);
    try {
      window.localStorage.setItem(STORAGE_KEY, resolved);
    } catch {
      // ignore storage failures
    }
  };

  const value = useMemo<CurrencyContextValue>(
    () => ({
      tier,
      setTier,
      enableResidentTier,
      usdToLkrRate,
      formatRoomRate: (usdAmount: number, lkrAmount: number) => {
        if (tier === 'RESIDENT' && enableResidentTier) {
          const usdEquiv = Math.round(lkrAmount / Math.max(1, usdToLkrRate));
          return {
            primary: `LKR ${Math.round(lkrAmount).toLocaleString('en-US')}`,
            secondary: `~$${usdEquiv.toLocaleString('en-US')} USD`,
            currency: 'LKR',
          };
        }
        const lkrEquiv = Math.round(usdAmount * usdToLkrRate);
        return {
          primary: `$${usdAmount.toLocaleString('en-US')}`,
          secondary: `~LKR ${lkrEquiv.toLocaleString('en-US')}`,
          currency: 'USD',
        };
      },
    }),
    [tier, enableResidentTier, usdToLkrRate],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
