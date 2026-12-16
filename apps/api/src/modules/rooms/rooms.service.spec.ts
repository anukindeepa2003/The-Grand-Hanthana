import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../app.module';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { RevalidateService } from '../../common/revalidate/revalidate.service';
import { AdminRoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

function makeDbMealPlan(overrides: Record<string, unknown> = {}) {
  return {
    id: 'mp-bb',
    code: 'BB',
    name: 'Bed & Breakfast',
    description: 'Breakfast included',
    applicableTier: 'BOTH',
    pricePerAdultPerNightUsd: '18.00',
    pricePerAdultPerNightLkr: '4500.00',
    childDiscountPct: '50.00',
    isActive: true,
    sortOrder: 1,
    createdAt: new Date('2026-12-16T00:00:00Z'),
    updatedAt: new Date('2026-12-16T00:00:00Z'),
    ...overrides,
  };
}

function makeDbCategory(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cat-1',
    slug: 'hanthana-suite',
    name: 'Hanthana Suite',
    badgeLabel: 'SUITE',
    shortDescription: 'Panoramic tea valley suite.',
    fullDescription: 'Full description of Hanthana Suite.',
    sizeSqm: 58,
    bedConfig: '1 King Bed',
    viewLabel: 'Tea Valley View',
    amenitiesJson: [{ iconKey: 'wifi', label: 'Wi-Fi' }],
    includedPerksJson: ['Breakfast'],
    intlBaseRateUsd: '185.00',
    intlBaseGuests: 2,
    intlMaxGuests: 3,
    intlExtraGuestRateUsd: '40.00',
    intlDefaultMealPlanId: 'mp-bb',
    intlDefaultMealPlan: makeDbMealPlan(),
    localBaseRateLkr: '42000.00',
    localBaseGuests: 2,
    localMaxGuests: 3,
    localExtraGuestRateLkr: '9000.00',
    localDefaultMealPlanId: 'mp-bb',
    localDefaultMealPlan: makeDbMealPlan(),
    bookingComUrl: 'https://www.booking.com/hotel/lk/grand-hanthana.html',
    otaToggleEnabled: true,
    featuredImageId: null,
    featuredImage: null,
    galleryImageIds: [],
    sortOrder: 1,
    isPublished: true,
    metaTitle: 'Hanthana Suite',
    metaDescription: 'Luxury suite in Hanthana.',
    createdAt: new Date('2026-12-16T00:00:00Z'),
    updatedAt: new Date('2026-12-16T00:00:00Z'),
    units: [{ id: 'unit-1' }, { id: 'unit-2' }],
    ...overrides,
  };
}

function makePrismaUniqueError() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  });
}

describe('RoomsService', () => {
  let prisma: {
    roomCategory: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    roomUnit: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    icalExportFeed: {
      create: ReturnType<typeof vi.fn>;
    };
    bookingRoomAllocation: {
      count: ReturnType<typeof vi.fn>;
    };
    mediaAsset: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    mealPlan: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let revalidate: { revalidateTags: ReturnType<typeof vi.fn> };
  let roomsService: RoomsService;

  beforeEach(() => {
    prisma = {
      roomCategory: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      roomUnit: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      icalExportFeed: {
        create: vi.fn(),
      },
      bookingRoomAllocation: {
        count: vi.fn().mockResolvedValue(0),
      },
      mediaAsset: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      mealPlan: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(
        async (ops: Array<Promise<unknown>> | ((tx: unknown) => Promise<unknown>)) =>
          typeof ops === 'function' ? ops(prisma) : Promise.all(ops),
      ),
    };

    auditLog = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    revalidate = {
      revalidateTags: vi.fn().mockResolvedValue(undefined),
    };

    roomsService = new RoomsService(
      prisma as unknown as PrismaService,
      auditLog as unknown as AuditLogService,
      revalidate as unknown as RevalidateService,
    );
  });

  it('listPublicRooms() returns published categories ordered by sortOrder with activeUnitCount, galleryImages, and numeric Decimals', async () => {
    const mediaId = '11111111-2222-4333-8444-555555555555';
    const mediaAsset = {
      id: mediaId,
      storagePath: `/uploads/${mediaId}.webp`,
      mediumPath: `/uploads/${mediaId}-md.webp`,
      thumbPath: `/uploads/${mediaId}-sm.webp`,
      altText: 'Suite gallery',
    };
    prisma.roomCategory.findMany.mockResolvedValue([
      makeDbCategory({ galleryImageIds: [mediaId] }),
    ]);
    prisma.mediaAsset.findMany.mockResolvedValue([mediaAsset]);

    const rooms = await roomsService.listPublicRooms();

    expect(prisma.roomCategory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isPublished: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    );
    expect(rooms).toHaveLength(1);
    expect(rooms[0].activeUnitCount).toBe(2);
    expect(rooms[0].intlBaseRateUsd).toBe(185);
    expect(rooms[0].intlExtraGuestRateUsd).toBe(40);
    expect(rooms[0].localBaseRateLkr).toBe(42000);
    expect(rooms[0].localExtraGuestRateLkr).toBe(9000);
    expect(rooms[0].intlDefaultMealPlan?.pricePerAdultPerNightUsd).toBe(18);
    expect(rooms[0].galleryImages).toEqual([mediaAsset]);
    expect('units' in (rooms[0] as Record<string, unknown>)).toBe(false);
  });

  it('getPublicRoomBySlug() throws NotFoundException when unpublished or missing and returns room + relatedRooms when published', async () => {
    prisma.roomCategory.findUnique.mockResolvedValue(null);
    await expect(
      roomsService.getPublicRoomBySlug('missing-slug'),
    ).rejects.toThrow(NotFoundException);

    prisma.roomCategory.findUnique.mockResolvedValue(
      makeDbCategory({ isPublished: false }),
    );
    await expect(
      roomsService.getPublicRoomBySlug('hanthana-suite'),
    ).rejects.toThrow(NotFoundException);

    prisma.roomCategory.findUnique.mockResolvedValue(makeDbCategory());
    prisma.roomCategory.findMany.mockResolvedValue([
      makeDbCategory({ id: 'cat-2', slug: 'mist-deluxe', name: 'Mist Deluxe' }),
    ]);

    const result = await roomsService.getPublicRoomBySlug('hanthana-suite');
    expect(result.room.slug).toBe('hanthana-suite');
    expect(result.room.activeUnitCount).toBe(2);
    expect(result.relatedRooms).toHaveLength(1);
    expect(result.relatedRooms[0].slug).toBe('mist-deluxe');
  });

  it('listAdminRooms() includes unpublished categories, units, and icalExportFeeds/icalImportFeeds summaries', async () => {
    prisma.roomCategory.findMany.mockResolvedValue([
      makeDbCategory({
        isPublished: false,
        units: [
          {
            id: 'unit-1',
            categoryId: 'cat-1',
            unitCode: 'HS-01',
            displayName: 'Suite 101',
            floorLabel: '1st Floor',
            notes: null,
            isActive: true,
            directBookingPaused: false,
            createdAt: new Date(),
            updatedAt: new Date(),
            exportFeeds: [
              {
                id: 'exp-1',
                channelLabel: 'Default',
                exportToken: 'a'.repeat(64),
                includeOtherOtaBlocks: true,
                excludeImportFeedId: null,
                isActive: true,
                lastPolledAt: null,
              },
            ],
            importFeeds: [
              {
                id: 'imp-1',
                channelName: 'BOOKING_COM',
                label: 'Booking.com',
                feedUrl: 'https://admin.booking.com/ical/123.ics',
                isActive: true,
                lastSyncedAt: null,
                lastSyncStatus: null,
                consecutiveFailures: 0,
              },
            ],
          },
        ],
      }),
    ]);

    const items = await roomsService.listAdminRooms();
    expect(items).toHaveLength(1);
    expect(items[0].units).toHaveLength(1);
    expect(items[0].units[0].icalExportFeeds).toHaveLength(1);
    expect(items[0].units[0].icalImportFeeds).toHaveLength(1);
    expect(items[0].units[0].icalExportFeeds[0].channelLabel).toBe('Default');
    expect(items[0].units[0].icalImportFeeds[0].channelName).toBe('BOOKING_COM');
  });

  it('createCategory() validates input, maps P2002 slug conflict to 409, logs audit, and revalidates ["rooms"]', async () => {
    const payload = {
      slug: 'hanthana-suite',
      name: 'Hanthana Suite',
      badgeLabel: 'SUITE',
      shortDescription: 'Panoramic tea valley suite.',
      fullDescription: 'Full description.',
      sizeSqm: 58,
      bedConfig: '1 King Bed',
      viewLabel: 'Tea Valley View',
      amenitiesJson: [{ iconKey: 'wifi', label: 'Wi-Fi' }],
      includedPerksJson: ['Breakfast'],
      intlBaseRateUsd: 185,
      intlBaseGuests: 2,
      intlMaxGuests: 3,
      intlExtraGuestRateUsd: 40,
      localBaseRateLkr: 42000,
      localBaseGuests: 2,
      localMaxGuests: 3,
      localExtraGuestRateLkr: 9000,
    };

    prisma.roomCategory.create.mockRejectedValueOnce(makePrismaUniqueError());
    await expect(
      roomsService.createCategory(payload, 'admin-1', '10.0.0.1'),
    ).rejects.toThrow(ConflictException);

    prisma.roomCategory.create.mockResolvedValueOnce(
      makeDbCategory({ units: [] }),
    );
    const created = await roomsService.createCategory(
      payload,
      'admin-1',
      '10.0.0.1',
    );
    expect(created.slug).toBe('hanthana-suite');
    expect(created.intlBaseRateUsd).toBe(185);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'ROOM_CATEGORY_CREATED',
        entityType: 'RoomCategory',
        entityId: created.id,
        ipAddress: '10.0.0.1',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['rooms']);
  });

  it('createUnit() creates RoomUnit + default IcalExportFeed with 64-char hex token in $transaction, logs audit, and calls revalidateTags(["rooms"])', async () => {
    prisma.roomCategory.findUnique.mockResolvedValue({
      id: 'cat-1',
      slug: 'hanthana-suite',
    });
    prisma.roomUnit.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'unit-101',
        ...data,
        createdAt: new Date('2026-12-16T00:00:00Z'),
        updatedAt: new Date('2026-12-16T00:00:00Z'),
      }),
    );
    prisma.icalExportFeed.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'feed-101',
        ...data,
        lastPolledAt: null,
        createdAt: new Date('2026-12-16T00:00:00Z'),
        updatedAt: new Date('2026-12-16T00:00:00Z'),
      }),
    );

    const result = await roomsService.createUnit(
      'cat-1',
      {
        unitCode: 'HS-01',
        displayName: 'Hanthana Suite 01',
        floorLabel: 'Upper Ridge',
      },
      'admin-1',
      '10.0.0.2',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.roomUnit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        categoryId: 'cat-1',
        unitCode: 'HS-01',
        displayName: 'Hanthana Suite 01',
        floorLabel: 'Upper Ridge',
        isActive: true,
        directBookingPaused: false,
      }),
    });
    expect(prisma.icalExportFeed.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        roomUnitId: 'unit-101',
        channelLabel: 'Default',
        includeOtherOtaBlocks: true,
        isActive: true,
        exportToken: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    });
    expect(result.unit.id).toBe('unit-101');
    expect(result.defaultExportFeed.exportToken).toMatch(/^[0-9a-f]{64}$/);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'ROOM_UNIT_CREATED',
        entityType: 'RoomUnit',
        entityId: 'unit-101',
        ipAddress: '10.0.0.2',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['rooms']);
  });

  it('updateContent() only mutates content fields (never rate fields), calls revalidateTags(["rooms", "room:..."])', async () => {
    const existing = makeDbCategory();
    prisma.roomCategory.findUnique.mockResolvedValue(existing);
    prisma.roomCategory.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        ...existing,
        ...data,
      }),
    );

    const updated = await roomsService.updateContent(
      'cat-1',
      {
        name: 'Updated Hanthana Suite',
        shortDescription: 'Updated marketing copy.',
        intlBaseRateUsd: 9999,
        localBaseRateLkr: 999999,
        bookingComUrl: 'https://evil.example.com',
        intlMaxGuests: 10,
      },
      'staff-1',
      '10.0.0.3',
    );

    const updateData = prisma.roomCategory.update.mock.calls[0][0].data;
    expect(updateData).toEqual({
      name: 'Updated Hanthana Suite',
      shortDescription: 'Updated marketing copy.',
    });
    expect('intlBaseRateUsd' in updateData).toBe(false);
    expect('localBaseRateLkr' in updateData).toBe(false);
    expect('bookingComUrl' in updateData).toBe(false);
    expect('intlMaxGuests' in updateData).toBe(false);
    expect(updated.name).toBe('Updated Hanthana Suite');
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'staff-1',
        action: 'ROOM_CATEGORY_CONTENT_UPDATED',
        entityType: 'RoomCategory',
        entityId: 'cat-1',
      }),
    );
    expect(revalidate.revalidateTags).toHaveBeenCalledWith([
      'rooms',
      'room:hanthana-suite',
    ]);
  });

  it('updateRates() rejects intlMaxGuests < intlBaseGuests and localMaxGuests < localBaseGuests with BadRequestException', async () => {
    prisma.roomCategory.findUnique.mockResolvedValue(
      makeDbCategory({
        intlBaseGuests: 2,
        intlMaxGuests: 3,
        localBaseGuests: 2,
        localMaxGuests: 3,
      }),
    );

    await expect(
      roomsService.updateRates('cat-1', { intlMaxGuests: 1 }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      roomsService.updateRates('cat-1', { intlBaseGuests: 4 }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      roomsService.updateRates('cat-1', { localMaxGuests: 1 }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.roomCategory.update).not.toHaveBeenCalled();

    prisma.roomCategory.update.mockResolvedValue(
      makeDbCategory({ intlBaseRateUsd: '210.00', intlMaxGuests: 4 }),
    );
    const updated = await roomsService.updateRates(
      'cat-1',
      { intlBaseRateUsd: 210, intlMaxGuests: 4 },
      'admin-1',
      '10.0.0.4',
    );
    expect(updated.intlBaseRateUsd).toBe(210);
    expect(revalidate.revalidateTags).toHaveBeenCalledWith([
      'rooms',
      'room:hanthana-suite',
    ]);
  });

  it('deleteUnit() and deleteCategory() throw 409 ConflictException when BookingRoomAllocations exist', async () => {
    prisma.roomUnit.findUnique.mockResolvedValue({
      id: 'unit-1',
      unitCode: 'HS-01',
    });
    prisma.bookingRoomAllocation.count.mockResolvedValueOnce(2);

    await expect(
      roomsService.deleteUnit('unit-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);
    expect(prisma.roomUnit.delete).not.toHaveBeenCalled();

    prisma.roomCategory.findUnique.mockResolvedValue(makeDbCategory());
    prisma.bookingRoomAllocation.count.mockResolvedValueOnce(1);

    await expect(
      roomsService.deleteCategory('cat-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);
    expect(prisma.roomCategory.delete).not.toHaveBeenCalled();

    prisma.bookingRoomAllocation.count.mockResolvedValue(0);
    prisma.roomUnit.delete.mockResolvedValue({ id: 'unit-1' });
    await roomsService.deleteUnit('unit-1', 'admin-1', '10.0.0.5');
    expect(prisma.roomUnit.delete).toHaveBeenCalledWith({ where: { id: 'unit-1' } });
    expect(revalidate.revalidateTags).toHaveBeenCalledWith(['rooms']);
  });

  it('enforces AdminRoomsController RBAC metadata and compiles AppModule cleanly', async () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.listAdminRooms),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.updateContent),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.createCategory),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.updateRates),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.deleteCategory),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.createUnit),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.updateUnit),
    ).toEqual(['SUPER_ADMIN']);
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminRoomsController.prototype.deleteUnit),
    ).toEqual(['SUPER_ADMIN']);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    expect(moduleRef.get(RoomsService)).toBeDefined();
    expect(moduleRef.get(AdminRoomsController)).toBeDefined();
    await moduleRef.close();
  });
});
