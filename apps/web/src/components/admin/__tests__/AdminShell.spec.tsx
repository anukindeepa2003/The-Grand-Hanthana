import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminShell } from '../AdminShell';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe('AdminShell RBAC gating & mobile navigation', () => {
  it('hides SUPER_ADMIN-only links (Pricing, Global Settings) for STAFF while keeping daily ops accessible', () => {
    render(
      <AdminShell
        user={{ id: 'u2', email: 'desk@grandhanthana.com', name: 'Front Desk', role: 'STAFF' }}
        onLogout={() => undefined}
      >
        <div>Dashboard Content</div>
      </AdminShell>,
    );

    expect(screen.getAllByText('Bookings').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Calendar').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Website').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /pricing/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /settings & staff/i })).not.toBeInTheDocument();
  });

  it('shows SUPER_ADMIN-only links for SUPER_ADMIN role', () => {
    render(
      <AdminShell
        user={{ id: 'u1', email: 'owner@grandhanthana.com', name: 'Owner', role: 'SUPER_ADMIN' }}
        onLogout={() => undefined}
      >
        <div>Dashboard Content</div>
      </AdminShell>,
    );

    expect(screen.getByRole('link', { name: /pricing/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /settings & staff/i })).toBeInTheDocument();
  });
});
