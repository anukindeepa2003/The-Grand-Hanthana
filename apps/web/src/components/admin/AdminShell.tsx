'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BedDouble,
  CalendarDays,
  ClipboardList,
  DollarSign,
  ExternalLink,
  Globe,
  Home,
  Link2,
  LogOut,
  Mail,
  MoreHorizontal,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { AdminUser } from '@/lib/admin-api';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: Home },
  { href: '/admin/bookings', label: 'Bookings', icon: ClipboardList },
  { href: '/admin/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/admin/website', label: 'Website', icon: Globe },
  { href: '/admin/rooms', label: 'Rooms & Units', icon: BedDouble },
  { href: '/admin/pricing', label: 'Pricing', icon: DollarSign, superAdminOnly: true },
  { href: '/admin/enquiries', label: 'Enquiries', icon: Mail },
  { href: '/admin/guests', label: 'Guests', icon: Users },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/integrations', label: 'iCal & Integrations', icon: Link2 },
  { href: '/admin/settings', label: 'Settings & Staff', icon: Settings, superAdminOnly: true },
];

export function AdminShell({
  user,
  onLogout,
  children,
}: {
  user: AdminUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleNav = ALL_NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || user.role === 'SUPER_ADMIN',
  );

  const moreItems = visibleNav.filter(
    (item) =>
      !['/admin', '/admin/bookings', '/admin/calendar', '/admin/website'].includes(item.href),
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--surface-inverse)]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-inverse)] text-[var(--surface-canvas)] lg:flex">
        <div className="border-b border-white/15 px-6 py-5">
          <p className="text-[10px] font-semibold tracking-widest text-[var(--accent-on-dark)] uppercase">
            Grand Hanthana
          </p>
          <p className="font-display mt-1 text-xl">Admin Console</p>
          <p className="mt-1 text-xs text-[var(--ink-inverse-muted)]">
            {user.name} · {user.role === 'SUPER_ADMIN' ? 'Owner' : 'Staff'}
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--surface-canvas)]'
                    : 'text-[var(--ink-inverse-muted)] hover:bg-white/10 hover:text-[var(--surface-canvas)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/15 p-4 text-xs">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between rounded-[10px] border border-white/15 px-3 py-2 text-[var(--ink-inverse-muted)] hover:text-[var(--surface-canvas)]"
          >
            <span>View Live Site</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[var(--ink-inverse-muted)] hover:bg-white/10 hover:text-[var(--surface-canvas)]"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-inverse)] px-4 py-3 text-[var(--surface-canvas)] lg:hidden">
        <div>
          <p className="font-display text-lg leading-none">Hanthana Admin</p>
          <p className="mt-0.5 text-[10px] text-[var(--ink-inverse-muted)]">
            {user.name} · {user.role === 'SUPER_ADMIN' ? 'Owner' : 'Staff'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1.5 text-[11px] font-medium"
          >
            Live <ExternalLink className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-screen px-4 pt-5 pb-24 sm:px-6 lg:ml-64 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile 5-Tab Fixed Bottom Bar (>=48px tap targets) */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--surface-raised)]/95 backdrop-blur lg:hidden"
      >
        {[
          { href: '/admin', label: 'Home', icon: Home },
          { href: '/admin/bookings', label: 'Bookings', icon: ClipboardList },
          { href: '/admin/calendar', label: 'Calendar', icon: CalendarDays },
          { href: '/admin/website', label: 'Website', icon: Globe },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
                active ? 'text-[var(--accent-primary)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[var(--ink-muted)]"
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Slide-Up Bottom Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <div
            className="fixed inset-0 bg-[#1B2B22]/60 backdrop-blur-xs"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative z-10 w-full rounded-t-[24px] bg-[var(--surface-canvas)] p-5 pb-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <p className="font-display text-xl">More Tools</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {moreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex min-h-[54px] items-center gap-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-raised)] px-4 py-3 text-xs font-semibold"
                  >
                    <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
