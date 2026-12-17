import { createHash } from 'node:crypto';
import dns from 'node:dns';
import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { AvailabilityService } from '../availability/availability.service';
import { ApiKeyGuard } from './api-key.guard';
import { IntegrationsService } from './integrations.service';

function mockPublicDnsOnce() {
  return vi.spyOn(dns.promises, 'lookup').mockResolvedValueOnce([
    { address: '93.184.216.34', family: 4 },
  ] as unknown as Awaited<ReturnType<typeof dns.promises.lookup>>);
}

describe('IntegrationsService & ApiKeyGuard', () => {
  let prisma: {
    apiKey: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    channelManagerCredential: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    channelRoomMapping: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    channelConnectionLog: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    roomCategory: { findMany: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let encryption: EncryptionService;
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let availability: { getCalendarAvailability: ReturnType<typeof vi.fn> };
  let service: IntegrationsService;
  let guard: ApiKeyGuard;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'test-master-encryption-key-for-task-8';
    encryption = new EncryptionService();
    auditLog = { record: vi.fn().mockResolvedValue(undefined) };
    availability = {
      getCalendarAvailability: vi.fn().mockResolvedValue({
        timezone: 'Asia/Colombo',
        days: [],
        units: [],
      }),
    };

    prisma = {
      apiKey: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'key-1',
            ...data,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: new Date('2026-12-17T00:00:00.000Z'),
          }),
        ),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'key-1', ...data }),
        ),
      },
      channelManagerCredential: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'cred-1',
            ...data,
            lastTestedAt: null,
            lastTestStatus: null,
            createdAt: new Date('2026-12-17T00:00:00.000Z'),
            updatedAt: new Date('2026-12-17T00:00:00.000Z'),
          }),
        ),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'cred-1',
            providerName: 'SiteMinder',
            apiEndpoint: 'https://api.siteminder.example.com/v1',
            maskedPreview: '************5678',
            isActive: true,
            ...data,
          }),
        ),
        delete: vi.fn().mockResolvedValue({}),
      },
      channelRoomMapping: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      channelConnectionLog: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: 'log-1' }),
      },
      roomCategory: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn(async (cb: (client: typeof prisma) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    service = new IntegrationsService(
      prisma as unknown as PrismaService,
      encryption,
      auditLog as unknown as AuditLogService,
      availability as unknown as AvailabilityService,
    );
    guard = new ApiKeyGuard(prisma as unknown as PrismaService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('createApiKey returns raw gh_cm_ secret once and stores SHA-256 hash + 8-char prefix', async () => {
    const res = await service.createApiKey(
      { name: 'SiteMinder Sync', scopes: ['cm:read'] },
      'admin-1',
      '127.0.0.1',
    );

    expect(res.secret).toMatch(/^gh_cm_[0-9a-f]{48}$/);
    const expectedHash = createHash('sha256')
      .update(res.secret, 'utf8')
      .digest('hex');

    expect(prisma.apiKey.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'SiteMinder Sync',
        keyPrefix: res.secret.slice(0, 8),
        keyHash: expectedHash,
        scopesJson: ['cm:read'],
      }),
    });
    expect(res.apiKey).not.toHaveProperty('keyHash');
    expect(res.apiKey).not.toHaveProperty('secret');
  });

  it('listApiKeys omits keyHash and raw secret', async () => {
    prisma.apiKey.findMany.mockResolvedValueOnce([
      {
        id: 'key-1',
        name: 'SiteMinder Sync',
        keyPrefix: 'gh_cm_ab',
        keyHash: 'secret-sha256-hash',
        scopesJson: ['cm:read'],
        lastUsedAt: null,
        revokedAt: null,
        createdById: 'admin-1',
        createdAt: new Date('2026-12-17T00:00:00.000Z'),
      },
    ]);

    const res = await service.listApiKeys();
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).not.toHaveProperty('keyHash');
    expect(res.items[0]).not.toHaveProperty('secret');
    expect(res.items[0].keyPrefix).toBe('gh_cm_ab');
  });

  it('ApiKeyGuard accepts valid Bearer or X-API-Key, updates lastUsedAt, and rejects revoked/invalid keys', async () => {
    const rawKey = 'gh_cm_0123456789abcdef0123456789abcdef0123456789abcdef';
    const keyHash = createHash('sha256').update(rawKey, 'utf8').digest('hex');

    const validReq: Record<string, unknown> = {
      headers: { authorization: `Bearer ${rawKey}` },
    };
    prisma.apiKey.findUnique.mockResolvedValueOnce({
      id: 'key-1',
      name: 'Channel Manager',
      keyPrefix: rawKey.slice(0, 8),
      keyHash,
      scopesJson: ['cm:read'],
      revokedAt: null,
    });

    const okCtx = {
      switchToHttp: () => ({ getRequest: () => validReq }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(okCtx)).resolves.toBe(true);
    expect(prisma.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'key-1' },
      data: { lastUsedAt: expect.any(Date) },
    });
    expect(validReq.apiKey).toEqual({
      id: 'key-1',
      name: 'Channel Manager',
      keyPrefix: rawKey.slice(0, 8),
      scopes: ['cm:read'],
    });

    // X-API-Key revoked key rejected
    prisma.apiKey.findUnique.mockResolvedValueOnce({
      id: 'key-2',
      name: 'Revoked',
      keyPrefix: rawKey.slice(0, 8),
      keyHash,
      scopesJson: ['cm:read'],
      revokedAt: new Date('2026-12-16T00:00:00.000Z'),
    });
    const revokedCtx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'x-api-key': rawKey } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(revokedCtx)).rejects.toThrow(
      UnauthorizedException,
    );

    // Invalid key rejected
    prisma.apiKey.findUnique.mockResolvedValueOnce(null);
    const badCtx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'x-api-key': 'gh_cm_invalid' } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(badCtx)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('createCredential validates apiEndpoint for SSRF, stores AES-encrypted payload, and returns maskedPreview only', async () => {
    await expect(
      service.createCredential({
        providerName: 'Local',
        apiEndpoint: 'http://127.0.0.1:8080/api',
        apiKey: 'super-secret-token-123456',
      }),
    ).rejects.toThrow(BadRequestException);

    mockPublicDnsOnce();

    const res = await service.createCredential(
      {
        providerName: 'SiteMinder',
        apiEndpoint: 'https://api.siteminder.example.com/v1',
        apiKey: 'sm-live-secret-9876',
      },
      'admin-1',
      '127.0.0.1',
    );

    expect(res.credential).not.toHaveProperty('encryptedPayload');
    expect(res.credential.maskedPreview).toBe('************9876');

    const createCallArg = prisma.channelManagerCredential.create.mock.calls[0][0];
    const decrypted = JSON.parse(
      encryption.decrypt(createCallArg.data.encryptedPayload),
    );
    expect(decrypted.apiKey).toBe('sm-live-secret-9876');
  });

  it('testCredential performs SSRF-safe HTTP probe and logs ChannelConnectionLog', async () => {
    mockPublicDnsOnce();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 })),
    );

    prisma.channelManagerCredential.findUnique.mockResolvedValueOnce({
      id: 'cred-1',
      providerName: 'SiteMinder',
      apiEndpoint: 'https://api.siteminder.example.com/v1/health',
      encryptedPayload: encryption.encrypt(JSON.stringify({ apiKey: 'secret-9876' })),
      maskedPreview: '*******9876',
      isActive: true,
    });

    const result = await service.testCredential('cred-1', 'admin-1', '127.0.0.1');

    expect(result.status).toBe('SUCCESS');
    expect(result.httpStatus).toBe(200);
    expect(result.credential).not.toHaveProperty('encryptedPayload');
    expect(prisma.channelConnectionLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        credentialId: 'cred-1',
        action: 'TEST_CONNECTION',
        status: 'SUCCESS',
        httpStatus: 200,
      }),
    });
  });

  it('regenerateApiKey revokes existing key and returns new raw secret once, and listCredentials never exposes encryptedPayload', async () => {
    prisma.apiKey.findUnique.mockResolvedValueOnce({
      id: 'key-old',
      name: 'Channel Manager',
      keyPrefix: 'gh_cm_11',
      keyHash: 'old-hash',
      scopesJson: ['cm:read'],
      revokedAt: null,
    });

    const regen = await service.regenerateApiKey('key-old', 'admin-1', '127.0.0.1');
    expect(regen.secret).toMatch(/^gh_cm_[0-9a-f]{48}$/);
    expect(regen.revokedKeyId).toBe('key-old');
    expect(prisma.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'key-old' },
      data: { revokedAt: expect.any(Date) },
    });

    prisma.channelManagerCredential.findMany.mockResolvedValueOnce([
      {
        id: 'cred-1',
        providerName: 'SiteMinder',
        apiEndpoint: 'https://api.siteminder.example.com/v1',
        encryptedPayload: 'iv:tag:cipher',
        maskedPreview: '********9876',
        isActive: true,
        lastTestedAt: null,
        lastTestStatus: null,
        createdAt: new Date('2026-12-17T00:00:00.000Z'),
        updatedAt: new Date('2026-12-17T00:00:00.000Z'),
      },
    ]);

    const creds = await service.listCredentials();
    expect(creds.items).toHaveLength(1);
    expect(creds.items[0]).not.toHaveProperty('encryptedPayload');
    expect(creds.items[0].maskedPreview).toBe('********9876');

    const avail = await service.getChannelAvailability({
      from: '2026-12-20',
      to: '2026-12-25',
    });
    expect(availability.getCalendarAvailability).toHaveBeenCalledWith({
      from: '2026-12-20',
      to: '2026-12-25',
      categoryId: undefined,
    });
    expect(avail.timezone).toBe('Asia/Colombo');
  });

  it('updateCredential merges partial payload fields into existing encrypted payload without wiping apiKey', async () => {
    const existingEncrypted = encryption.encrypt(
      JSON.stringify({ apiKey: 'existing-secret-9876', propertyId: 'PROP-1' }),
    );
    prisma.channelManagerCredential.findUnique.mockResolvedValueOnce({
      id: 'cred-1',
      providerName: 'SiteMinder',
      apiEndpoint: 'https://api.siteminder.example.com/v1',
      encryptedPayload: existingEncrypted,
      maskedPreview: '****************9876',
      isActive: true,
      lastTestedAt: null,
      lastTestStatus: null,
      createdAt: new Date('2026-12-17T00:00:00.000Z'),
      updatedAt: new Date('2026-12-17T00:00:00.000Z'),
    });

    const res = await service.updateCredential(
      'cred-1',
      { propertyId: 'PROP-2' },
      'admin-1',
      '127.0.0.1',
    );

    const updateCallArg = prisma.channelManagerCredential.update.mock.calls[0][0];
    const decrypted = JSON.parse(
      encryption.decrypt(updateCallArg.data.encryptedPayload),
    );
    expect(decrypted.apiKey).toBe('existing-secret-9876');
    expect(decrypted.propertyId).toBe('PROP-2');
    expect(res.credential.maskedPreview).toBe('************9876');
  });
});
