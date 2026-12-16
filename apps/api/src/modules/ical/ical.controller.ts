import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { IcalExportService } from './ical.export.service';
import { IcalSyncService } from './ical.sync.service';

@Controller('ical')
export class PublicIcalController {
  constructor(
    @Inject(IcalExportService)
    private readonly icalExportService: IcalExportService,
  ) {}

  @Get('export/:unitId/:token.ics')
  async exportCalendar(
    @Param('unitId') unitId: string,
    @Param('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const { ics } = await this.icalExportService.exportFeedIcs(unitId, token);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.status(HttpStatus.OK).send(ics);
  }
}

@Controller('admin/ical')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminIcalController {
  constructor(
    @Inject(IcalSyncService)
    private readonly icalSyncService: IcalSyncService,
  ) {}

  @Get('feeds')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listFeeds() {
    return this.icalSyncService.listFeeds();
  }

  @Post('export-feeds')
  @Roles('SUPER_ADMIN')
  async createExportFeed(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.icalSyncService.createExportFeed(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('export-feeds/:id/rotate')
  @HttpCode(HttpStatus.OK)
  @Roles('SUPER_ADMIN')
  async rotateExportFeed(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.icalSyncService.rotateExportFeed(
      id,
      actor.id,
      extractClientIp(req),
    );
  }

  @Delete('export-feeds/:id')
  @Roles('SUPER_ADMIN')
  async deleteExportFeed(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.icalSyncService.deleteExportFeed(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Post('import-feeds')
  @Roles('SUPER_ADMIN')
  async createImportFeed(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.icalSyncService.createImportFeed(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Patch('import-feeds/:id')
  @Roles('SUPER_ADMIN')
  async updateImportFeed(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.icalSyncService.updateImportFeed(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Delete('import-feeds/:id')
  @Roles('SUPER_ADMIN')
  async deleteImportFeed(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.icalSyncService.deleteImportFeed(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @Roles('SUPER_ADMIN', 'STAFF')
  async syncNow(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.icalSyncService.triggerManualSync(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Get('logs')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listLogs(@Query() query: unknown) {
    return this.icalSyncService.listSyncLogs(query);
  }
}
