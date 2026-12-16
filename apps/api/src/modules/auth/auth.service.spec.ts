import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { AuthService } from './auth.service';

const ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long-1234';
const REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long-5678';

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

describe('AuthService', () => {
  let jwtService: JwtService;
  let configService: ConfigService;
  let auditLogService: { record: ReturnType<typeof vi.fn> };
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    refreshToken: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let authService: AuthService;
  let passwordHash: string;

  beforeEach(async () => {
    passwordHash = await argon2.hash('HanthanaSecret!2026', {
      type: argon2.argon2id,
    });

    jwtService = new JwtService({});
    configService = {
      get: vi.fn((key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return ACCESS_SECRET;
        if (key === 'JWT_REFRESH_SECRET') return REFRESH_SECRET;
        return undefined;
      }),
    } as unknown as ConfigService;

    auditLogService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    prisma = {
      user: {
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue(undefined),
      },
      refreshToken: {
        create: vi.fn().mockResolvedValue({ id: 'rt-1' }),
        findUnique: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (callback: (tx: typeof prisma) => unknown) =>
        callback(prisma),
      ),
    };

    authService = new AuthService(
      prisma as unknown as PrismaService,
      jwtService,
      configService,
      auditLogService as unknown as AuditLogService,
    );
  });

  it('verifies Argon2id password, stores hashed refresh token, logs audit, and returns safe user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'admin@grandhanthana.com',
      passwordHash,
      name: 'Grand Hanthana Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
    });

    const result = await authService.login(
      { email: 'ADMIN@grandhanthana.com', password: 'HanthanaSecret!2026' },
      { userAgent: 'Vitest-UA', ipAddress: '127.0.0.1' },
    );

    expect(result.user).toEqual({
      id: 'user-1',
      email: 'admin@grandhanthana.com',
      name: 'Grand Hanthana Super Admin',
      role: 'SUPER_ADMIN',
    });
    expect(
      (result.user as unknown as Record<string, unknown>).passwordHash,
    ).toBeUndefined();
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();

    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    const createCall = prisma.refreshToken.create.mock.calls[0][0];
    expect(createCall.data.userId).toBe('user-1');
    expect(createCall.data.tokenHash).toBe(sha256(result.refreshToken));
    expect(createCall.data.tokenHash).not.toBe(result.refreshToken);
    expect(createCall.data.userAgent).toBe('Vitest-UA');
    expect(createCall.data.expiresAt).toBeInstanceOf(Date);

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1' },
        data: { lastLoginAt: expect.any(Date) },
      }),
    );

    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: 'user-1',
        ipAddress: '127.0.0.1',
      }),
    );
  });

  it('throws UnauthorizedException for invalid password', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'admin@grandhanthana.com',
      passwordHash,
      name: 'Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
    });

    await expect(
      authService.login({
        email: 'admin@grandhanthana.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    expect(auditLogService.record).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException for inactive user even when password matches', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      email: 'staff@grandhanthana.com',
      passwordHash,
      name: 'Inactive Staff',
      role: 'STAFF',
      isActive: false,
    });

    await expect(
      authService.login({
        email: 'staff@grandhanthana.com',
        password: 'HanthanaSecret!2026',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('rotates refresh token inside a transaction and revokes the old token', async () => {
    const oldToken = await jwtService.signAsync(
      {
        sub: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        type: 'refresh',
        jti: 'old-jti-1',
      },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-old',
      userId: 'user-1',
      tokenHash: sha256(oldToken),
      userAgent: 'Safari-iOS',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    const rotated = await authService.refresh(oldToken, {
      userAgent: 'Safari-iOS',
    });

    expect(rotated.user).toEqual({
      id: 'user-1',
      email: 'admin@grandhanthana.com',
      name: 'Admin',
      role: 'SUPER_ADMIN',
    });
    expect(rotated.refreshToken).not.toBe(oldToken);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'rt-old', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(prisma.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        tokenHash: sha256(rotated.refreshToken),
      }),
    });
  });

  it('revokes all active user sessions and throws UnauthorizedException when a revoked refresh token is reused', async () => {
    const reusedToken = await jwtService.signAsync(
      {
        sub: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        type: 'refresh',
        jti: 'reused-jti',
      },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-revoked',
      userId: 'user-1',
      tokenHash: sha256(reusedToken),
      userAgent: 'Safari-iOS',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 10_000),
      user: {
        id: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    await expect(authService.refresh(reusedToken)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('resolves transaction cleanly and revokes all active tokens outside transaction on concurrent refresh race (count === 0)', async () => {
    const concurrentToken = await jwtService.signAsync(
      {
        sub: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        type: 'refresh',
        jti: 'race-jti',
      },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-race',
      userId: 'user-1',
      tokenHash: sha256(concurrentToken),
      userAgent: 'Safari-iOS',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'user-1',
        email: 'admin@grandhanthana.com',
        name: 'Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    const txClient = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn(),
      },
    };
    let txResolvedValue: unknown;
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof txClient) => Promise<unknown>) => {
        txResolvedValue = await callback(txClient);
        return txResolvedValue;
      },
    );

    await expect(authService.refresh(concurrentToken)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(txResolvedValue).toBe(false);
    expect(txClient.refreshToken.updateMany).toHaveBeenCalledTimes(1);
    expect(txClient.refreshToken.create).not.toHaveBeenCalled();
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revokes the current refresh token on logout when present', async () => {
    const token = 'some-raw-refresh-token';
    await authService.logout(token);

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });

    prisma.refreshToken.updateMany.mockClear();
    await authService.logout(undefined);
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});
