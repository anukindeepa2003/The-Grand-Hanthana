import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AvailabilityModule } from '../availability/availability.module';
import { ApiKeyGuard } from './api-key.guard';
import { CmV1Controller } from './cm-v1.controller';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';

@Module({
  imports: [AuthModule, AvailabilityModule],
  controllers: [IntegrationsController, CmV1Controller],
  providers: [IntegrationsService, ApiKeyGuard],
  exports: [IntegrationsService, ApiKeyGuard],
})
export class IntegrationsModule {}
