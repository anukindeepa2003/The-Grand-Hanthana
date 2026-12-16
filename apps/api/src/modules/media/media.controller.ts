import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { z } from 'zod';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import {
  MAX_MEDIA_BYTES,
  MediaService,
  type UploadedMediaFile,
} from './media.service';

const UploadBodySchema = z.object({
  altText: z.string().trim().max(300).optional(),
});

const MediaListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

const UpdateAltTextSchema = z.object({
  altText: z.string().trim().max(300),
});

@Controller('admin/media')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MediaController {
  constructor(@Inject(MediaService) private readonly mediaService: MediaService) {}

  @Post('upload')
  @Roles('SUPER_ADMIN', 'STAFF')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_MEDIA_BYTES },
    }),
  )
  async upload(
    @UploadedFile() file: UploadedMediaFile | undefined,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const normalizedBody =
      body && typeof body === 'object' ? { ...(body as object) } : {};
    const parsed = UploadBodySchema.safeParse(normalizedBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const media = await this.mediaService.upload(file, {
      altText: parsed.data.altText,
      actorId: actor.id,
      ipAddress: extractClientIp(req),
    });

    return { media };
  }

  @Get()
  @Roles('SUPER_ADMIN', 'STAFF')
  async list(@Query() query: unknown) {
    const parsed = MediaListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    return this.mediaService.list(parsed.data);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateAltText(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const parsed = UpdateAltTextSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const media = await this.mediaService.updateAltText(
      id,
      parsed.data.altText,
      actor.id,
      extractClientIp(req),
    );
    return { media };
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  async remove(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.mediaService.remove(id, actor.id, extractClientIp(req));
    return { ok: true };
  }
}
