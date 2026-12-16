import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(
    @Inject(RoomsService) private readonly roomsService: RoomsService,
  ) {}

  @Get()
  async listPublicRooms() {
    const items = await this.roomsService.listPublicRooms();
    return { items };
  }

  @Get(':slug')
  async getPublicRoom(@Param('slug') slug: string) {
    return this.roomsService.getPublicRoomBySlug(slug);
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminRoomsController {
  constructor(
    @Inject(RoomsService) private readonly roomsService: RoomsService,
  ) {}

  @Get('rooms')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listAdminRooms() {
    const items = await this.roomsService.listAdminRooms();
    return { items };
  }

  @Post('rooms')
  @Roles('SUPER_ADMIN')
  async createCategory(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const room = await this.roomsService.createCategory(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { room };
  }

  @Patch('rooms/:id/content')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateContent(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const room = await this.roomsService.updateContent(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { room };
  }

  @Patch('rooms/:id/rates')
  @Roles('SUPER_ADMIN')
  async updateRates(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const room = await this.roomsService.updateRates(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { room };
  }

  @Delete('rooms/:id')
  @Roles('SUPER_ADMIN')
  async deleteCategory(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.roomsService.deleteCategory(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Post('rooms/:categoryId/units')
  @Roles('SUPER_ADMIN')
  async createUnit(
    @Param('categoryId') categoryId: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.roomsService.createUnit(
      categoryId,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Patch('units/:id')
  @Roles('SUPER_ADMIN')
  async updateUnit(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const unit = await this.roomsService.updateUnit(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { unit };
  }

  @Delete('units/:id')
  @Roles('SUPER_ADMIN')
  async deleteUnit(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.roomsService.deleteUnit(id, actor.id, extractClientIp(req));
    return { ok: true };
  }
}
