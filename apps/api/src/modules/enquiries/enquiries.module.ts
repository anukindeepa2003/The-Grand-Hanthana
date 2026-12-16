import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  AdminEnquiriesController,
  EnquiriesController,
} from './enquiries.controller';
import { EnquiriesService } from './enquiries.service';

@Module({
  imports: [AuthModule],
  controllers: [EnquiriesController, AdminEnquiriesController],
  providers: [EnquiriesService],
  exports: [EnquiriesService],
})
export class EnquiriesModule {}
