import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AvailabilityModule } from '../availability/availability.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PricingModule } from '../pricing/pricing.module';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { HoldExpiryService } from './hold-expiry.service';

@Module({
  imports: [
    AuthModule,
    AvailabilityModule,
    PricingModule,
    NotificationsModule,
  ],
  controllers: [BookingsController, AdminBookingsController],
  providers: [BookingsService, HoldExpiryService],
  exports: [BookingsService, HoldExpiryService],
})
export class BookingsModule {}
