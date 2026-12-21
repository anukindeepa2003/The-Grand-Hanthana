'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { adminFetch, type AdminUser } from '@/lib/admin-api';
import { AdminShell } from './AdminShell';

interface AdminAuthCtx {
  user: AdminUser | null;
  reloadUser: () => Promise<void>;
}

const Ctx = createContext<AdminAuthCtx>({ user: null, reloadUser: async () => undefined });

export function useAdminUser() {
  return useContext(Ctx);
}

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = async () => {
    try {
      const res = await adminFetch<{ user: AdminUser }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
      if (pathname !== '/admin/login') {
        router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pathname === '/admin/login') {
      setLoading(false);
      return;
    }
    void loadUser();
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await adminFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setUser(null);
    router.replace('/admin/login');
  };

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] text-sm text-[var(--ink-muted)]">
        Loading Grand Hanthana Admin...
      </div>
    );
  }

  return (
    <Ctx.Provider value={{ user, reloadUser: loadUser }}>
      <AdminShell user={user} onLogout={handleLogout}>
        {children}
      </AdminShell>
    </Ctx.Provider>
  );
}
