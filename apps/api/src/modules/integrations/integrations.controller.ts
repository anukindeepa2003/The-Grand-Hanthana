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
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { IntegrationsService } from './integrations.service';

@Controller('admin/integrations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class IntegrationsController {
  constructor(
    @Inject(IntegrationsService)
    private readonly integrationsService: IntegrationsService,
  ) {}

  @Get('api-keys')
  async listApiKeys() {
    return this.integrationsService.listApiKeys();
  }

  @Post('api-keys')
  async createApiKey(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.createApiKey(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('api-keys/:id/regenerate')
  @HttpCode(HttpStatus.OK)
  async regenerateApiKey(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.regenerateApiKey(
      id,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('api-keys/:id/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeApiKey(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.revokeApiKey(
      id,
      actor.id,
      extractClientIp(req),
    );
  }

  @Get('credentials')
  async listCredentials() {
    return this.integrationsService.listCredentials();
  }

  @Post('credentials')
  async createCredential(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.createCredential(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Patch('credentials/:id')
  async updateCredential(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.updateCredential(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('credentials/:id/test')
  @HttpCode(HttpStatus.OK)
  async testCredential(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.testCredential(
      id,
      actor.id,
      extractClientIp(req),
    );
  }

  @Delete('credentials/:id')
  async deleteCredential(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.integrationsService.deleteCredential(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Get('mappings')
  async listMappings(@Query() query: unknown) {
    return this.integrationsService.listMappings(query);
  }

  @Post('mappings')
  async createMapping(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.createMapping(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Patch('mappings/:id')
  async updateMapping(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.integrationsService.updateMapping(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Delete('mappings/:id')
  async deleteMapping(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.integrationsService.deleteMapping(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Get('logs')
  async listLogs(@Query() query: unknown) {
    return this.integrationsService.listConnectionLogs(query);
  }
}
