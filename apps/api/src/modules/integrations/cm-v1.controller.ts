import { Controller, Get, Inject, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiKeyGuard,
  type AuthenticatedApiKeyRequest,
} from './api-key.guard';
import { IntegrationsService } from './integrations.service';

@Controller('v1/cm')
@UseGuards(ApiKeyGuard)
export class CmV1Controller {
  constructor(
    @Inject(IntegrationsService)
    private readonly integrationsService: IntegrationsService,
  ) {}

  @Get('ping')
  ping(@Req() req: AuthenticatedApiKeyRequest) {
    return {
      ok: true,
      service: 'grand-hanthana-cm-v1',
      timestamp: new Date().toISOString(),
      apiKey: req.apiKey ?? null,
    };
  }

  @Get('rooms')
  async getRooms() {
    return this.integrationsService.listChannelRooms();
  }

  @Get('availability')
  async getAvailability(@Query() query: unknown) {
    return this.integrationsService.getChannelAvailability(query);
  }
}
