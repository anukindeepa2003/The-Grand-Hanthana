'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PublicFaqItem } from '@/lib/types';

export function FaqAccordion({ items }: { items: PublicFaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  if (items.length === 0) return null;

  return (
    <div className="han-stagger space-y-3">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className={`overflow-hidden rounded-[22px] border transition-colors duration-300 ${
              isOpen
                ? 'border-[var(--border-strong)]/40 bg-[var(--surface-tint)] shadow-2xs'
                : 'border-transparent bg-[var(--surface-tint)]/85 hover:bg-[var(--surface-tint)]'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-xs font-semibold tracking-wider text-[var(--surface-inverse)] uppercase sm:px-6"
            >
              <span>{item.question}</span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                  isOpen
                    ? 'bg-[var(--surface-inverse)] text-[var(--surface-canvas)]'
                    : 'bg-[var(--surface-canvas)] text-[var(--surface-inverse)]'
                }`}
              >
                <Plus
                  className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                    isOpen ? 'rotate-45' : 'rotate-0'
                  }`}
                />
              </span>
            </button>
            <div className="han-accordion-body" data-open={isOpen ? 'true' : 'false'}>
              <div className="han-accordion-inner">
                <div className="px-5 pb-5 text-sm leading-relaxed text-[var(--ink-muted)] sm:px-6">
                  {item.answer}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
