import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Metadata, type OutputInfo } from 'sharp';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
export const ALLOWED_RASTER_FORMATS = new Set([
  'jpeg',
  'png',
  'webp',
  'avif',
  'tiff',
]);

export interface MediaConfigReader {
  get(key: string): string | undefined;
}

export interface UploadedMediaFile {
  originalname: string;
  mimetype?: string;
  size?: number;
  buffer: Buffer;
}

export interface MediaUploadOptions {
  altText?: string;
  actorId?: string;
  ipAddress?: string;
}

export interface MediaListParams {
  page?: number;
  limit?: number;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Optional()
    @Inject(ConfigService)
    private readonly configService?: MediaConfigReader,
  ) {}

  private getUploadDir(): string {
    const raw =
      this.configService?.get('UPLOAD_DIR') ??
      process.env.UPLOAD_DIR ??
      './uploads';
    return path.resolve(raw);
  }

  private sanitizeFilename(rawName: string | undefined): string {
    const base = path.basename((rawName ?? '').replace(/\0/g, '').trim());
    if (!base) {
      return 'upload';
    }
    return base.slice(0, 255);
  }

  private async safeUnlink(filePath: string): Promise<void> {
    try {
      await unlink(filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'ENOENT') {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to unlink media file ${filePath}: ${message}`);
    }
  }

  async upload(
    file: UploadedMediaFile | undefined,
    options: MediaUploadOptions = {},
  ) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException('Image file is required');
    }

    if (
      file.buffer.length > MAX_MEDIA_BYTES ||
      (file.size !== undefined && file.size > MAX_MEDIA_BYTES)
    ) {
      throw new PayloadTooLargeException(
        'Uploaded image exceeds maximum size of 10 MB',
      );
    }

    let metadata: Metadata;
    try {
      metadata = await sharp(file.buffer).metadata();
    } catch {
      throw new BadRequestException('Invalid or corrupted image file');
    }

    if (!metadata.format || !ALLOWED_RASTER_FORMATS.has(metadata.format)) {
      throw new BadRequestException(
        'Unsupported image format. Allowed raster formats: JPEG, PNG, WebP, AVIF, TIFF',
      );
    }

    let mainResult: { data: Buffer; info: OutputInfo };
    let mediumResult: { data: Buffer; info: OutputInfo };
    let thumbResult: { data: Buffer; info: OutputInfo };

    try {
      // Calling .rotate() without .withMetadata() auto-orients pixels and strips EXIF/GPS metadata.
      const makePipeline = () => sharp(file.buffer).rotate();
      [mainResult, mediumResult, thumbResult] = await Promise.all([
        makePipeline()
          .resize({ width: 1920, withoutEnlargement: true })
          .webp({ quality: 84 })
          .toBuffer({ resolveWithObject: true }),
        makePipeline()
          .resize({ width: 1200, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer({ resolveWithObject: true }),
        makePipeline()
          .resize({ width: 480, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer({ resolveWithObject: true }),
      ]);
    } catch {
      throw new BadRequestException('Unable to decode raster image payload');
    }

    const id = randomUUID();
    const uploadDir = this.getUploadDir();
    const mainFilename = `${id}.webp`;
    const mediumFilename = `${id}-md.webp`;
    const thumbFilename = `${id}-sm.webp`;

    const writtenPaths: string[] = [];
    try {
      await mkdir(uploadDir, { recursive: true });
      const filesToWrite: Array<[string, Buffer]> = [
        [path.join(uploadDir, mainFilename), mainResult.data],
        [path.join(uploadDir, mediumFilename), mediumResult.data],
        [path.join(uploadDir, thumbFilename), thumbResult.data],
      ];

      for (const [targetPath, buffer] of filesToWrite) {
        await writeFile(targetPath, buffer);
        writtenPaths.push(targetPath);
      }

      const created = await this.prisma.mediaAsset.create({
        data: {
          id,
          originalFilename: this.sanitizeFilename(file.originalname),
          storagePath: `/uploads/${mainFilename}`,
          mediumPath: `/uploads/${mediumFilename}`,
          thumbPath: `/uploads/${thumbFilename}`,
          mimeType: 'image/webp',
          width: mainResult.info.width,
          height: mainResult.info.height,
          sizeBytes: mainResult.info.size,
          altText: options.altText?.trim() ?? '',
          uploadedById: options.actorId ?? null,
        },
      });

      await this.auditLog.record({
        userId: options.actorId,
        action: 'MEDIA_UPLOADED',
        entityType: 'MediaAsset',
        entityId: created.id,
        after: created,
        ipAddress: options.ipAddress,
      });

      return created;
    } catch (error) {
      await Promise.all(writtenPaths.map((p) => this.safeUnlink(p)));
      throw error;
    }
  }

  async list(params: MediaListParams = {}) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 24));

    const [items, total] = await Promise.all([
      this.prisma.mediaAsset.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          uploadedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.mediaAsset.count(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async updateAltText(
    id: string,
    altText: string,
    actorId?: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.mediaAsset.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Media asset not found');
    }

    const updated = await this.prisma.mediaAsset.update({
      where: { id },
      data: { altText: altText.trim() },
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'MEDIA_UPDATED',
      entityType: 'MediaAsset',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    return updated;
  }

  async remove(id: string, actorId?: string, ipAddress?: string): Promise<void> {
    const existing = await this.prisma.mediaAsset.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Media asset not found');
    }

    await this.prisma.mediaAsset.delete({
      where: { id },
    });

    const uploadDir = this.getUploadDir();
    const filePaths = [
      existing.storagePath,
      existing.mediumPath,
      existing.thumbPath,
    ]
      .filter((p): p is string => typeof p === 'string' && p.length > 0)
      .map((urlPath) => path.join(uploadDir, path.basename(urlPath)));

    await Promise.all(filePaths.map((p) => this.safeUnlink(p)));

    await this.auditLog.record({
      userId: actorId,
      action: 'MEDIA_DELETED',
      entityType: 'MediaAsset',
      entityId: id,
      before: existing,
      ipAddress,
    });
  }
}
