import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import type { AuthUser } from './auth-cookies';
import { ROLES_KEY } from './roles.decorator';
import { RolesGuard } from './roles.guard';

function createMockContext(
  requiredRoles: UserRole[] | undefined,
  user: AuthUser | undefined,
): { context: ExecutionContext; reflector: Reflector } {
  class DummyHandler {}
  const reflector = new Reflector();

  if (requiredRoles !== undefined) {
    Reflect.defineMetadata(ROLES_KEY, requiredRoles, DummyHandler);
  }

  const context = {
    getHandler: () => DummyHandler,
    getClass: () => DummyHandler,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;

  return { context, reflector };
}

describe('RolesGuard', () => {
  const superAdmin: AuthUser = {
    id: 'u-1',
    email: 'owner@grandhanthana.com',
    name: 'Owner',
    role: 'SUPER_ADMIN',
  };

  const staffUser: AuthUser = {
    id: 'u-2',
    email: 'desk@grandhanthana.com',
    name: 'Front Desk',
    role: 'STAFF',
  };

  it('allows SUPER_ADMIN on @Roles("SUPER_ADMIN") and @Roles("SUPER_ADMIN", "STAFF")', () => {
    const single = createMockContext(['SUPER_ADMIN'], superAdmin);
    expect(new RolesGuard(single.reflector).canActivate(single.context)).toBe(
      true,
    );

    const both = createMockContext(['SUPER_ADMIN', 'STAFF'], superAdmin);
    expect(new RolesGuard(both.reflector).canActivate(both.context)).toBe(true);
  });

  it('allows STAFF on @Roles("SUPER_ADMIN", "STAFF")', () => {
    const both = createMockContext(['SUPER_ADMIN', 'STAFF'], staffUser);
    expect(new RolesGuard(both.reflector).canActivate(both.context)).toBe(true);
  });

  it('rejects STAFF with ForbiddenException on @Roles("SUPER_ADMIN")', () => {
    const adminOnly = createMockContext(['SUPER_ADMIN'], staffUser);
    const guard = new RolesGuard(adminOnly.reflector);

    expect(() => guard.canActivate(adminOnly.context)).toThrow(
      ForbiddenException,
    );
  });

  it('rejects unauthenticated request with ForbiddenException when @Roles is set', () => {
    const adminOnly = createMockContext(['SUPER_ADMIN'], undefined);
    const guard = new RolesGuard(adminOnly.reflector);

    expect(() => guard.canActivate(adminOnly.context)).toThrow(
      ForbiddenException,
    );
  });

  it('allows access when no @Roles metadata is present', () => {
    const unrestricted = createMockContext(undefined, staffUser);
    expect(
      new RolesGuard(unrestricted.reflector).canActivate(unrestricted.context),
    ).toBe(true);
  });
});
