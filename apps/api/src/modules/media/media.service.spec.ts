import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import { MediaController } from './media.controller';
import type { MediaConfigReader } from './media.service';
import { MAX_MEDIA_BYTES, MediaService } from './media.service';

describe('MediaService', () => {
  let uploadDir: string;
  let prisma: {
    mediaAsset: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let configService: MediaConfigReader;
  let mediaService: MediaService;

  beforeEach(async () => {
    uploadDir = await mkdtemp(path.join(os.tmpdir(), 'hanthana-media-test-'));

    prisma = {
      mediaAsset: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          ...data,
          createdAt: new Date('2026-12-16T00:00:00Z'),
        })),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    auditLog = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    configService = {
      get: vi.fn((key: string) => (key === 'UPLOAD_DIR' ? uploadDir : undefined)),
    };

    mediaService = new MediaService(
      prisma as unknown as PrismaService,
      auditLog as unknown as AuditLogService,
      configService,
    );
  });

  afterEach(async () => {
    await rm(uploadDir, { recursive: true, force: true });
  });

  it('converts a valid PNG into main, medium, and thumb WebP files, records dimensions, and logs audit', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 2400,
        height: 1600,
        channels: 3,
        background: { r: 27, g: 43, b: 34 },
      },
    })
      .png()
      .toBuffer();

    const asset = await mediaService.upload(
      {
        originalname: '../hilltop-mist.png',
        mimetype: 'image/png',
        size: pngBuffer.length,
        buffer: pngBuffer,
      },
      {
        altText: 'Misty Hanthana ridge',
        actorId: 'staff-1',
        ipAddress: '10.0.0.5',
      },
    );

    expect(asset.originalFilename).toBe('hilltop-mist.png');
    expect(asset.mimeType).toBe('image/webp');
    expect(asset.storagePath).toMatch(/^\/uploads\/[0-9a-f-]+\.webp$/);
    expect(asset.mediumPath).toMatch(/^\/uploads\/[0-9a-f-]+-md\.webp$/);
    expect(asset.thumbPath).toMatch(/^\/uploads\/[0-9a-f-]+-sm\.webp$/);
    expect(asset.width).toBe(1920);
    expect(asset.height).toBe(1280);
    expect(asset.sizeBytes).toBeGreaterThan(0);
    expect(asset.altText).toBe('Misty Hanthana ridge');

    const mainFile = path.join(uploadDir, path.basename(asset.storagePath));
    const medFile = path.join(uploadDir, path.basename(asset.mediumPath));
    const thumbFile = path.join(uploadDir, path.basename(asset.thumbPath));

    expect(existsSync(mainFile)).toBe(true);
    expect(existsSync(medFile)).toBe(true);
    expect(existsSync(thumbFile)).toBe(true);

    const [mainBuf, medBuf, thumbBuf] = await Promise.all([
      readFile(mainFile),
      readFile(medFile),
      readFile(thumbFile),
    ]);
    const [mainMeta, medMeta, thumbMeta] = await Promise.all([
      sharp(mainBuf).metadata(),
      sharp(medBuf).metadata(),
      sharp(thumbBuf).metadata(),
    ]);

    expect(mainMeta.format).toBe('webp');
    expect(mainMeta.width).toBe(1920);
    expect(medMeta.format).toBe('webp');
    expect(medMeta.width).toBe(1200);
    expect(thumbMeta.format).toBe('webp');
    expect(thumbMeta.width).toBe(480);

    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'staff-1',
        action: 'MEDIA_UPLOADED',
        entityType: 'MediaAsset',
        entityId: asset.id,
        ipAddress: '10.0.0.5',
      }),
    );
  });

  it('strips EXIF/GPS metadata from uploaded JPEG images', async () => {
    const jpegWithExif = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 154, g: 111, b: 68 },
      },
    })
      .jpeg()
      .withMetadata({
        exif: {
          IFD0: {
            Make: 'SecretPhoneCamera',
            ImageDescription: 'Private GPS coordinates',
          },
        },
      })
      .toBuffer();

    const inputMeta = await sharp(jpegWithExif).metadata();
    expect(inputMeta.exif).toBeDefined();

    const asset = await mediaService.upload(
      {
        originalname: 'phone-photo.jpg',
        mimetype: 'image/jpeg',
        size: jpegWithExif.length,
        buffer: jpegWithExif,
      },
      { actorId: 'staff-1' },
    );

    const mainFile = path.join(uploadDir, path.basename(asset.storagePath));
    const outputMeta = await sharp(await readFile(mainFile)).metadata();

    expect(outputMeta.format).toBe('webp');
    expect(outputMeta.exif).toBeUndefined();
    expect(outputMeta.xmp).toBeUndefined();
    expect(outputMeta.iptc).toBeUndefined();
    expect(asset.width).toBe(800);
    expect(asset.height).toBe(600);
  });

  it('rejects an SVG script payload renamed to evil.jpg with BadRequestException and writes 0 files (Review Focus #4)', async () => {
    const svgBuffer = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      'utf8',
    );

    await expect(
      mediaService.upload(
        {
          originalname: 'evil.jpg',
          mimetype: 'image/jpeg',
          size: svgBuffer.length,
          buffer: svgBuffer,
        },
        { actorId: 'staff-1' },
      ),
    ).rejects.toThrow(BadRequestException);

    const filesOnDisk = await readdir(uploadDir);
    expect(filesOnDisk).toHaveLength(0);
    expect(prisma.mediaAsset.create).not.toHaveBeenCalled();
  });

  it('rejects HTML and GIF payloads with BadRequestException and writes 0 files', async () => {
    const htmlBuffer = Buffer.from(
      '<!doctype html><html><script>alert(1)</script></html>',
      'utf8',
    );
    await expect(
      mediaService.upload(
        {
          originalname: 'fake.png',
          mimetype: 'image/png',
          size: htmlBuffer.length,
          buffer: htmlBuffer,
        },
        { actorId: 'staff-1' },
      ),
    ).rejects.toThrow(BadRequestException);

    const gifBuffer = await sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .gif()
      .toBuffer();

    await expect(
      mediaService.upload(
        {
          originalname: 'animated.gif',
          mimetype: 'image/gif',
          size: gifBuffer.length,
          buffer: gifBuffer,
        },
        { actorId: 'staff-1' },
      ),
    ).rejects.toThrow(BadRequestException);

    const filesOnDisk = await readdir(uploadDir);
    expect(filesOnDisk).toHaveLength(0);
    expect(prisma.mediaAsset.create).not.toHaveBeenCalled();
  });

  it('rejects payloads larger than 10 MB with PayloadTooLargeException and writes 0 files (Review Focus #4)', async () => {
    const oversizedBuffer = Buffer.alloc(MAX_MEDIA_BYTES + 1, 0);

    await expect(
      mediaService.upload(
        {
          originalname: 'huge.jpg',
          mimetype: 'image/jpeg',
          size: oversizedBuffer.length,
          buffer: oversizedBuffer,
        },
        { actorId: 'staff-1' },
      ),
    ).rejects.toThrow(PayloadTooLargeException);

    const filesOnDisk = await readdir(uploadDir);
    expect(filesOnDisk).toHaveLength(0);
    expect(prisma.mediaAsset.create).not.toHaveBeenCalled();
  });

  it('deletes MediaAsset, unlinks files ignoring ENOENT, and writes AuditLog', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 200,
        height: 150,
        channels: 3,
        background: { r: 40, g: 80, b: 60 },
      },
    })
      .png()
      .toBuffer();

    const created = await mediaService.upload(
      {
        originalname: 'terrace.png',
        size: pngBuffer.length,
        buffer: pngBuffer,
      },
      { actorId: 'staff-1' },
    );

    // Delete one file beforehand to confirm ENOENT is ignored cleanly
    await rm(path.join(uploadDir, path.basename(created.thumbPath)));

    prisma.mediaAsset.findUnique.mockResolvedValue(created);
    prisma.mediaAsset.delete.mockResolvedValue(created);

    await mediaService.remove(created.id, 'admin-1', '10.0.0.9');

    expect(prisma.mediaAsset.delete).toHaveBeenCalledWith({
      where: { id: created.id },
    });
    expect(await readdir(uploadDir)).toHaveLength(0);
    expect(auditLog.record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'MEDIA_DELETED',
        entityType: 'MediaAsset',
        entityId: created.id,
        ipAddress: '10.0.0.9',
      }),
    );

    prisma.mediaAsset.findUnique.mockResolvedValue(null);
    await expect(
      mediaService.remove('missing-id', 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('lists media paginated newest-first, updates altText with audit log, and enforces controller RBAC metadata', async () => {
    prisma.mediaAsset.findMany.mockResolvedValue([{ id: 'm-1' }]);
    prisma.mediaAsset.count.mockResolvedValue(25);

    const page = await mediaService.list({ page: 2, limit: 10 });
    expect(page.total).toBe(25);
    expect(page.totalPages).toBe(3);
    expect(prisma.mediaAsset.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      }),
    );

    const existing = { id: 'm-1', altText: 'Old' };
    const updated = { id: 'm-1', altText: 'New terrace alt' };
    prisma.mediaAsset.findUnique.mockResolvedValue(existing);
    prisma.mediaAsset.update.mockResolvedValue(updated);

    const result = await mediaService.updateAltText(
      'm-1',
      '  New terrace alt  ',
      'staff-1',
      '10.0.0.4',
    );
    expect(result.altText).toBe('New terrace alt');
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'MEDIA_UPDATED',
        entityId: 'm-1',
      }),
    );

    expect(
      Reflect.getMetadata(ROLES_KEY, MediaController.prototype.upload),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, MediaController.prototype.list),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, MediaController.prototype.updateAltText),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata(ROLES_KEY, MediaController.prototype.remove),
    ).toEqual(['SUPER_ADMIN']);
  });
});
