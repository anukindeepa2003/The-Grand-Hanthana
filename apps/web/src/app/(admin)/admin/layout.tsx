import React from 'react';
import type { Metadata } from 'next';
import { AdminAuthGate } from '@/components/admin/AdminAuthProvider';

export const metadata: Metadata = {
  title: 'Admin Console | The Grand Hanthana',
  manifest: '/admin/manifest.webmanifest',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminAuthGate>{children}</AdminAuthGate>;
}
