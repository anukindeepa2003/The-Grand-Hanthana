import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let prisma: {
    user: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    refreshToken: {
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let auditLogService: { record: ReturnType<typeof vi.fn> };
  let usersService: UsersService;

  beforeEach(() => {
    prisma = {
      user: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      $transaction: vi.fn(
        async (callback: (tx: typeof prisma) => Promise<unknown>) =>
          callback(prisma),
      ),
    };

    auditLogService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    usersService = new UsersService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  it('creates a staff user with Argon2id password hash, safe projection, and USER_CREATED audit log', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'user-staff-1',
        email: data.email,
        name: data.name,
        role: data.role,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      }),
    );

    const created = await usersService.create(
      {
        email: 'FrontDesk@GrandHanthana.com',
        password: 'StaffPassword!2026',
        name: 'Front Desk Officer',
        role: 'STAFF',
      },
      'admin-1',
      '10.0.0.1',
    );

    expect(created.email).toBe('frontdesk@grandhanthana.com');
    expect(
      (created as unknown as Record<string, unknown>).passwordHash,
    ).toBeUndefined();

    const createCall = prisma.user.create.mock.calls[0][0];
    expect(createCall.data.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(
      argon2.verify(createCall.data.passwordHash, 'StaffPassword!2026'),
    ).resolves.toBe(true);

    expect(auditLogService.record).toHaveBeenCalledWith({
      userId: 'admin-1',
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: 'user-staff-1',
      after: created,
      ipAddress: '10.0.0.1',
    });
  });

  it('throws ConflictException when creating a user with an existing email or P2002 race', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-id' });

    await expect(
      usersService.create(
        {
          email: 'admin@grandhanthana.com',
          password: 'Password!2026',
          name: 'Dup',
          role: 'STAFF',
        },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);

    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    await expect(
      usersService.create(
        {
          email: 'race@grandhanthana.com',
          password: 'Password!2026',
          name: 'Race User',
          role: 'STAFF',
        },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks demoting or deactivating the last active SUPER_ADMIN inside a Serializable transaction', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@grandhanthana.com',
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.user.count.mockResolvedValue(1);

    await expect(
      usersService.update('admin-1', { role: 'STAFF' }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      usersService.update('admin-1', { isActive: false }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(auditLogService.record).not.toHaveBeenCalled();
  });

  it('updates a user and writes USER_UPDATED audit log when safe', async () => {
    const before = {
      id: 'staff-1',
      email: 'staff@grandhanthana.com',
      name: 'Staff One',
      role: 'STAFF' as const,
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    };
    const after = { ...before, name: 'Senior Staff One', isActive: false };

    prisma.user.findUnique.mockResolvedValue(before);
    prisma.user.update.mockResolvedValue(after);

    const updated = await usersService.update(
      'staff-1',
      { name: 'Senior Staff One', isActive: false },
      'admin-1',
      '10.0.0.2',
    );

    expect(updated).toEqual(after);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'staff-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(auditLogService.record).toHaveBeenCalledWith({
      userId: 'admin-1',
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: 'staff-1',
      before,
      after,
      ipAddress: '10.0.0.2',
    });
  });

  it('blocks deleting self or the last active SUPER_ADMIN inside a Serializable transaction', async () => {
    await expect(usersService.remove('admin-1', 'admin-1')).rejects.toThrow(
      BadRequestException,
    );

    prisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@grandhanthana.com',
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.user.count.mockResolvedValue(1);

    await expect(usersService.remove('admin-1', 'admin-2')).rejects.toThrow(
      BadRequestException,
    );

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('deletes an eligible user inside a Serializable transaction and writes USER_DELETED audit log', async () => {
    const target = {
      id: 'staff-1',
      email: 'staff@grandhanthana.com',
      name: 'Staff One',
      role: 'STAFF' as const,
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    };

    prisma.user.findUnique.mockResolvedValue(target);
    prisma.user.delete.mockResolvedValue(target);

    await usersService.remove('staff-1', 'admin-1', '10.0.0.3');

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({
      where: { id: 'staff-1' },
    });
    expect(auditLogService.record).toHaveBeenCalledWith({
      userId: 'admin-1',
      action: 'USER_DELETED',
      entityType: 'User',
      entityId: 'staff-1',
      before: target,
      ipAddress: '10.0.0.3',
    });
  });
});
