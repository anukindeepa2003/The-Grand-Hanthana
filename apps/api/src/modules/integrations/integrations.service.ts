import { createHash, randomBytes } from 'node:crypto';
import { IsoDateSchema } from '@hanthana/shared';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ChannelLogStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { SsrfValidator } from '../../common/network/ssrf.validator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { parseOrThrow } from '../rooms/rooms.service';

const CreateApiKeySchema = z.object({
  name: z.string().trim().min(1).max(120),
  scopes: z.array(z.string().trim().min(1).max(60)).min(1).default(['cm:read']),
});

const CredentialPayloadValueSchema = z.union([
  z.string().min(1),
  z.record(z.string(), z.unknown()),
]);

const CreateCredentialSchema = z
  .object({
    providerName: z.string().trim().min(1).max(120),
    apiEndpoint: z.string().trim().url().max(2000),
    apiKey: z.string().trim().min(1).max(500).optional(),
    apiSecret: z.string().trim().min(1).max(500).optional(),
    propertyId: z.string().trim().min(1).max(120).optional(),
    payload: CredentialPayloadValueSchema.optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) =>
      data.payload !== undefined ||
      data.apiKey !== undefined ||
      data.apiSecret !== undefined,
    {
      message: 'Credentials payload or apiKey is required',
      path: ['apiKey'],
    },
  );

const UpdateCredentialSchema = z
  .object({
    providerName: z.string().trim().min(1).max(120).optional(),
    apiEndpoint: z.string().trim().url().max(2000).optional(),
    apiKey: z.string().trim().min(1).max(500).optional(),
    apiSecret: z.string().trim().min(1).max(500).optional(),
    propertyId: z.string().trim().min(1).max(120).optional(),
    payload: CredentialPayloadValueSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const MappingListQuerySchema = z.object({
  credentialId: z.string().trim().min(1).optional(),
});

const CreateMappingSchema = z.object({
  credentialId: z.string().trim().min(1),
  roomCategoryId: z.string().trim().min(1),
  roomUnitId: z.string().trim().min(1).nullable().optional(),
  externalRoomId: z.string().trim().min(1).max(160),
  externalRatePlanId: z.string().trim().max(160).nullable().optional(),
  isActive: z.boolean().default(true),
});

const UpdateMappingSchema = z
  .object({
    roomCategoryId: z.string().trim().min(1).optional(),
    roomUnitId: z.string().trim().min(1).nullable().optional(),
    externalRoomId: z.string().trim().min(1).max(160).optional(),
    externalRatePlanId: z.string().trim().max(160).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

const ConnectionLogsQuerySchema = z.object({
  credentialId: z.string().trim().min(1).optional(),
  action: z
    .enum(['TEST_CONNECTION', 'SYNC_ATTEMPT', 'FALLBACK_TRIGGERED'])
    .optional(),
  status: z.enum(['SUCCESS', 'FAILURE']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const ChannelAvailabilityQuerySchema = z
  .object({
    from: IsoDateSchema,
    to: IsoDateSchema,
    categoryId: z.string().trim().min(1).optional(),
  })
  .refine((d) => d.to > d.from, {
    message: 'to date must be after from date',
    path: ['to'],
  });

const SAFE_CREDENTIAL_SUMMARY_SELECT = {
  id: true,
  providerName: true,
  apiEndpoint: true,
  isActive: true,
} as const;

function hashApiKey(rawKey: string): string {
  return createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

function generateRawApiKey(): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const rawKey = `gh_cm_${randomBytes(24).toString('hex')}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 8),
    keyHash: hashApiKey(rawKey),
  };
}

function serializeApiKeyRecord(row: {
  id: string;
  name: string;
  keyPrefix: string;
  scopesJson: unknown;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdById: string | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    scopes: Array.isArray(row.scopesJson) ? row.scopesJson : [],
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
    isActive: row.revokedAt === null,
    createdById: row.createdById,
    createdAt: row.createdAt,
  };
}

function serializeCredentialRecord(row: {
  id: string;
  providerName: string;
  apiEndpoint: string;
  maskedPreview: string;
  isActive: boolean;
  lastTestedAt: Date | null;
  lastTestStatus: ChannelLogStatus | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { mappings?: number; connectionLogs?: number };
}) {
  return {
    id: row.id,
    providerName: row.providerName,
    apiEndpoint: row.apiEndpoint,
    maskedPreview: row.maskedPreview,
    isActive: row.isActive,
    lastTestedAt: row.lastTestedAt,
    lastTestStatus: row.lastTestStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(row._count ? { _count: row._count } : {}),
  };
}

@Injectable()
export class IntegrationsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EncryptionService) private readonly encryption: EncryptionService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(AvailabilityService)
    private readonly availability: AvailabilityService,
  ) {}

  // ============================================================================
  // API Keys (External Channel Manager -> Hanthana v1 API)
  // ============================================================================

  async listApiKeys() {
    const rows = await this.prisma.apiKey.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: rows.map((row) => serializeApiKeyRecord(row)),
    };
  }

  async createApiKey(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = parseOrThrow(CreateApiKeySchema, input);
    const { rawKey, keyPrefix, keyHash } = generateRawApiKey();

    const created = await this.prisma.apiKey.create({
      data: {
        name: parsed.name,
        keyPrefix,
        keyHash,
        scopesJson: parsed.scopes as unknown as Prisma.InputJsonValue,
        createdById: actorId ?? null,
      },
    });

    const apiKey = serializeApiKeyRecord(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'API_KEY_CREATED',
      entityType: 'ApiKey',
      entityId: created.id,
      after: {
        id: created.id,
        name: created.name,
        keyPrefix: created.keyPrefix,
        scopes: parsed.scopes,
      },
      ipAddress,
    });

    return { apiKey, secret: rawKey };
  }

  async regenerateApiKey(id: string, actorId?: string, ipAddress?: string) {
    const existing = await this.prisma.apiKey.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    const now = new Date();
    const { rawKey, keyPrefix, keyHash } = generateRawApiKey();

    const created = await this.prisma.$transaction(async (tx) => {
      if (!existing.revokedAt) {
        await tx.apiKey.update({
          where: { id },
          data: { revokedAt: now },
        });
      }

      return tx.apiKey.create({
        data: {
          name: existing.name,
          keyPrefix,
          keyHash,
          scopesJson: existing.scopesJson as Prisma.InputJsonValue,
          createdById: actorId ?? existing.createdById ?? null,
        },
      });
    });

    const apiKey = serializeApiKeyRecord(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'API_KEY_REGENERATED',
      entityType: 'ApiKey',
      entityId: created.id,
      before: { revokedKeyId: existing.id, keyPrefix: existing.keyPrefix },
      after: { id: created.id, keyPrefix: created.keyPrefix },
      ipAddress,
    });

    return {
      apiKey,
      secret: rawKey,
      revokedKeyId: existing.id,
    };
  }

  async revokeApiKey(id: string, actorId?: string, ipAddress?: string) {
    const existing = await this.prisma.apiKey.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    const updated = existing.revokedAt
      ? existing
      : await this.prisma.apiKey.update({
          where: { id },
          data: { revokedAt: new Date() },
        });

    const apiKey = serializeApiKeyRecord(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'API_KEY_REVOKED',
      entityType: 'ApiKey',
      entityId: id,
      ipAddress,
    });

    return { apiKey };
  }

  // ============================================================================
  // Channel Manager Credentials (AES-256-GCM Encrypted)
  // ============================================================================

  private normalizeCredentialPayload(input: {
    apiKey?: string;
    apiSecret?: string;
    propertyId?: string;
    payload?: string | Record<string, unknown>;
  }): { jsonString: string; maskedPreview: string } {
    let payloadObj: Record<string, unknown>;
    if (typeof input.payload === 'string') {
      payloadObj = { secret: input.payload };
    } else if (input.payload && typeof input.payload === 'object') {
      payloadObj = { ...input.payload };
    } else {
      payloadObj = {};
    }

    if (input.apiKey !== undefined) payloadObj.apiKey = input.apiKey;
    if (input.apiSecret !== undefined) payloadObj.apiSecret = input.apiSecret;
    if (input.propertyId !== undefined) payloadObj.propertyId = input.propertyId;

    const secretCandidate =
      (typeof payloadObj.apiKey === 'string' && payloadObj.apiKey) ||
      (typeof payloadObj.apiSecret === 'string' && payloadObj.apiSecret) ||
      (typeof payloadObj.token === 'string' && payloadObj.token) ||
      (typeof payloadObj.secret === 'string' && payloadObj.secret) ||
      (typeof payloadObj.password === 'string' && payloadObj.password) ||
      Object.values(payloadObj).find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      ) ||
      'configured';

    return {
      jsonString: JSON.stringify(payloadObj),
      maskedPreview: this.encryption.maskSecret(secretCandidate),
    };
  }

  async listCredentials() {
    const rows = await this.prisma.channelManagerCredential.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { mappings: true, connectionLogs: true },
        },
      },
    });
    return {
      items: rows.map((row) => serializeCredentialRecord(row)),
    };
  }

  async createCredential(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = parseOrThrow(CreateCredentialSchema, input);
    await SsrfValidator.assertSafeUrl(parsed.apiEndpoint);

    const { jsonString, maskedPreview } = this.normalizeCredentialPayload(parsed);
    const encryptedPayload = this.encryption.encrypt(jsonString);

    const created = await this.prisma.channelManagerCredential.create({
      data: {
        providerName: parsed.providerName,
        apiEndpoint: parsed.apiEndpoint,
        encryptedPayload,
        maskedPreview,
        isActive: parsed.isActive,
      },
    });

    const credential = serializeCredentialRecord(created);
    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_CREDENTIAL_CREATED',
      entityType: 'ChannelManagerCredential',
      entityId: created.id,
      after: credential,
      ipAddress,
    });

    return { credential };
  }

  async updateCredential(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(UpdateCredentialSchema, input);
    const existing = await this.prisma.channelManagerCredential.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Channel manager credential not found');
    }

    if (parsed.apiEndpoint !== undefined) {
      await SsrfValidator.assertSafeUrl(parsed.apiEndpoint);
    }

    let encryptedPayloadUpdate:
      | { encryptedPayload: string; maskedPreview: string }
      | undefined;

    if (
      parsed.payload !== undefined ||
      parsed.apiKey !== undefined ||
      parsed.apiSecret !== undefined ||
      parsed.propertyId !== undefined
    ) {
      let existingPayloadObj: Record<string, unknown> = {};
      if (typeof parsed.payload !== 'string') {
        try {
          const decrypted = JSON.parse(
            this.encryption.decrypt(existing.encryptedPayload),
          ) as unknown;
          if (
            decrypted &&
            typeof decrypted === 'object' &&
            !Array.isArray(decrypted)
          ) {
            existingPayloadObj = decrypted as Record<string, unknown>;
          }
        } catch {
          existingPayloadObj = {};
        }
      }

      const mergedPayload =
        typeof parsed.payload === 'string'
          ? parsed.payload
          : parsed.payload && typeof parsed.payload === 'object'
            ? { ...existingPayloadObj, ...parsed.payload }
            : existingPayloadObj;

      const { jsonString, maskedPreview } = this.normalizeCredentialPayload({
        ...parsed,
        payload: mergedPayload,
      });
      encryptedPayloadUpdate = {
        encryptedPayload: this.encryption.encrypt(jsonString),
        maskedPreview,
      };
    }

    const updated = await this.prisma.channelManagerCredential.update({
      where: { id },
      data: {
        ...(parsed.providerName !== undefined
          ? { providerName: parsed.providerName }
          : {}),
        ...(parsed.apiEndpoint !== undefined
          ? { apiEndpoint: parsed.apiEndpoint }
          : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        ...(encryptedPayloadUpdate ?? {}),
      },
    });

    const credential = serializeCredentialRecord(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_CREDENTIAL_UPDATED',
      entityType: 'ChannelManagerCredential',
      entityId: id,
      before: serializeCredentialRecord(existing),
      after: credential,
      ipAddress,
    });

    return { credential };
  }

  async testCredential(id: string, actorId?: string, ipAddress?: string) {
    const existing = await this.prisma.channelManagerCredential.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Channel manager credential not found');
    }

    const now = new Date();
    let authHeaders: Record<string, string> = {};
    try {
      const decrypted = JSON.parse(
        this.encryption.decrypt(existing.encryptedPayload),
      ) as Record<string, unknown>;
      const bearer =
        typeof decrypted.token === 'string'
          ? decrypted.token
          : typeof decrypted.apiKey === 'string'
            ? decrypted.apiKey
            : undefined;
      if (bearer) {
        authHeaders = {
          Authorization: `Bearer ${bearer}`,
        };
      }
    } catch {
      // Decryption failure will be surfaced if endpoint rejects unauthenticated probe
    }

    let status: ChannelLogStatus = 'FAILURE';
    let httpStatus: number | null = null;
    let message = '';

    try {
      const response = await SsrfValidator.safeFetch(existing.apiEndpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
          ...authHeaders,
        },
        timeoutMs: 10_000,
        maxRedirects: 3,
      });
      httpStatus = response.status;
      if (response.ok) {
        status = 'SUCCESS';
        message = `Connection probe succeeded with HTTP ${response.status}`;
      } else {
        status = 'FAILURE';
        message = `Connection probe returned HTTP ${response.status} ${response.statusText}`.trim();
      }
    } catch (error) {
      status = 'FAILURE';
      message =
        error instanceof Error ? error.message : 'Connection probe failed';
    }

    const updated = await this.prisma.channelManagerCredential.update({
      where: { id },
      data: {
        lastTestedAt: now,
        lastTestStatus: status,
      },
    });

    await this.prisma.channelConnectionLog.create({
      data: {
        credentialId: id,
        action: 'TEST_CONNECTION',
        status,
        httpStatus,
        message,
      },
    });

    const credential = serializeCredentialRecord(updated);
    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_CREDENTIAL_TESTED',
      entityType: 'ChannelManagerCredential',
      entityId: id,
      after: { status, httpStatus, message },
      ipAddress,
    });

    return {
      status,
      httpStatus,
      message,
      testedAt: now,
      credential,
    };
  }

  async deleteCredential(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.channelManagerCredential.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Channel manager credential not found');
    }

    await this.prisma.channelManagerCredential.delete({ where: { id } });

    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_CREDENTIAL_DELETED',
      entityType: 'ChannelManagerCredential',
      entityId: id,
      before: serializeCredentialRecord(existing),
      ipAddress,
    });
  }

  // ============================================================================
  // Channel Room Mappings & Connection Logs
  // ============================================================================

  async listMappings(query: unknown) {
    const parsed = parseOrThrow(MappingListQuerySchema, query ?? {});
    const items = await this.prisma.channelRoomMapping.findMany({
      where: {
        ...(parsed.credentialId ? { credentialId: parsed.credentialId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        credential: { select: SAFE_CREDENTIAL_SUMMARY_SELECT },
        roomCategory: { select: { id: true, name: true, slug: true } },
        roomUnit: { select: { id: true, unitCode: true, displayName: true } },
      },
    });
    return { items };
  }

  private async assertMappingReferences(
    credentialId: string,
    roomCategoryId: string,
    roomUnitId: string | null | undefined,
  ): Promise<void> {
    const [cred, category] = await Promise.all([
      this.prisma.channelManagerCredential.findUnique({
        where: { id: credentialId },
        select: { id: true },
      }),
      this.prisma.roomCategory.findUnique({
        where: { id: roomCategoryId },
        select: { id: true },
      }),
    ]);

    if (!cred) {
      throw new NotFoundException('Channel manager credential not found');
    }
    if (!category) {
      throw new NotFoundException('Room category not found');
    }

    if (roomUnitId) {
      const unit = await this.prisma.roomUnit.findUnique({
        where: { id: roomUnitId },
        select: { id: true, categoryId: true },
      });
      if (!unit) {
        throw new NotFoundException('Room unit not found');
      }
      if (unit.categoryId !== roomCategoryId) {
        throw new BadRequestException(
          'roomUnitId does not belong to the specified roomCategoryId',
        );
      }
    }
  }

  async createMapping(input: unknown, actorId?: string, ipAddress?: string) {
    const parsed = parseOrThrow(CreateMappingSchema, input);
    await this.assertMappingReferences(
      parsed.credentialId,
      parsed.roomCategoryId,
      parsed.roomUnitId,
    );

    const mapping = await this.prisma.channelRoomMapping.create({
      data: {
        credentialId: parsed.credentialId,
        roomCategoryId: parsed.roomCategoryId,
        roomUnitId: parsed.roomUnitId ?? null,
        externalRoomId: parsed.externalRoomId,
        externalRatePlanId: parsed.externalRatePlanId || null,
        isActive: parsed.isActive,
      },
      include: {
        credential: { select: SAFE_CREDENTIAL_SUMMARY_SELECT },
        roomCategory: { select: { id: true, name: true, slug: true } },
        roomUnit: { select: { id: true, unitCode: true, displayName: true } },
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_MAPPING_CREATED',
      entityType: 'ChannelRoomMapping',
      entityId: mapping.id,
      after: mapping,
      ipAddress,
    });

    return { mapping };
  }

  async updateMapping(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = parseOrThrow(UpdateMappingSchema, input);
    const existing = await this.prisma.channelRoomMapping.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Channel room mapping not found');
    }

    const nextCategoryId = parsed.roomCategoryId ?? existing.roomCategoryId;
    const nextUnitId =
      parsed.roomUnitId !== undefined ? parsed.roomUnitId : existing.roomUnitId;
    await this.assertMappingReferences(
      existing.credentialId,
      nextCategoryId,
      nextUnitId,
    );

    const mapping = await this.prisma.channelRoomMapping.update({
      where: { id },
      data: {
        ...(parsed.roomCategoryId !== undefined
          ? { roomCategoryId: parsed.roomCategoryId }
          : {}),
        ...(parsed.roomUnitId !== undefined
          ? { roomUnitId: parsed.roomUnitId }
          : {}),
        ...(parsed.externalRoomId !== undefined
          ? { externalRoomId: parsed.externalRoomId }
          : {}),
        ...(parsed.externalRatePlanId !== undefined
          ? { externalRatePlanId: parsed.externalRatePlanId || null }
          : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
      include: {
        credential: { select: SAFE_CREDENTIAL_SUMMARY_SELECT },
        roomCategory: { select: { id: true, name: true, slug: true } },
        roomUnit: { select: { id: true, unitCode: true, displayName: true } },
      },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_MAPPING_UPDATED',
      entityType: 'ChannelRoomMapping',
      entityId: id,
      before: existing,
      after: mapping,
      ipAddress,
    });

    return { mapping };
  }

  async deleteMapping(
    id: string,
    actorId?: string,
    ipAddress?: string,
  ): Promise<void> {
    const existing = await this.prisma.channelRoomMapping.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Channel room mapping not found');
    }

    await this.prisma.channelRoomMapping.delete({ where: { id } });

    await this.auditLog.record({
      userId: actorId,
      action: 'CHANNEL_MAPPING_DELETED',
      entityType: 'ChannelRoomMapping',
      entityId: id,
      before: existing,
      ipAddress,
    });
  }

  async listConnectionLogs(query: unknown) {
    const parsed = parseOrThrow(ConnectionLogsQuerySchema, query ?? {});
    const { credentialId, action, status, page, limit } = parsed;

    const where: Prisma.ChannelConnectionLogWhereInput = {
      ...(credentialId ? { credentialId } : {}),
      ...(action ? { action } : {}),
      ...(status ? { status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.channelConnectionLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          credential: { select: SAFE_CREDENTIAL_SUMMARY_SELECT },
        },
      }),
      this.prisma.channelConnectionLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ============================================================================
  // External Channel Manager v1 API Queries
  // ============================================================================

  async listChannelRooms() {
    const categories = await this.prisma.roomCategory.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        units: {
          where: { isActive: true },
          orderBy: { unitCode: 'asc' },
          select: {
            id: true,
            unitCode: true,
            displayName: true,
            floorLabel: true,
            directBookingPaused: true,
          },
        },
        channelMappings: {
          where: { isActive: true },
          select: {
            id: true,
            roomUnitId: true,
            externalRoomId: true,
            externalRatePlanId: true,
            credential: { select: SAFE_CREDENTIAL_SUMMARY_SELECT },
          },
        },
      },
    });

    return {
      items: categories.map((cat) => ({
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        intlBaseRateUsd: Number(cat.intlBaseRateUsd),
        intlBaseGuests: cat.intlBaseGuests,
        intlMaxGuests: cat.intlMaxGuests,
        localBaseRateLkr: Number(cat.localBaseRateLkr),
        localBaseGuests: cat.localBaseGuests,
        localMaxGuests: cat.localMaxGuests,
        units: cat.units,
        channelMappings: cat.channelMappings,
      })),
    };
  }

  async getChannelAvailability(query: unknown) {
    const parsed = parseOrThrow(ChannelAvailabilityQuerySchema, query ?? {});
    return this.availability.getCalendarAvailability({
      from: parsed.from,
      to: parsed.to,
      categoryId: parsed.categoryId,
    });
  }
}
