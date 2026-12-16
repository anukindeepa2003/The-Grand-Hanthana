import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  AdminPricingConfigController,
  PricingConfigController,
} from './pricing-config.controller';
import { PricingConfigService } from './pricing-config.service';
import { AdminRoomsController, RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

@Module({
  imports: [AuthModule],
  controllers: [
    RoomsController,
    AdminRoomsController,
    PricingConfigController,
    AdminPricingConfigController,
  ],
  providers: [RoomsService, PricingConfigService],
  exports: [RoomsService, PricingConfigService],
})
export class RoomsModule {}
