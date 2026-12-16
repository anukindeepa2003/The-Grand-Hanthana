import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AvailabilityModule } from '../availability/availability.module';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  AdminIcalController,
  PublicIcalController,
} from './ical.controller';
import { IcalExportService } from './ical.export.service';
import { IcalSyncService } from './ical.sync.service';

@Module({
  imports: [AuthModule, AvailabilityModule, NotificationsModule],
  controllers: [PublicIcalController, AdminIcalController],
  providers: [IcalExportService, IcalSyncService],
  exports: [IcalExportService, IcalSyncService],
})
export class IcalModule {}
