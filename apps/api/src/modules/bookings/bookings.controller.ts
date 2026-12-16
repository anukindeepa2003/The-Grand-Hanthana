import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { extractClientIp } from '../../common/auth/auth-cookies';
import { BookingsService } from './bookings.service';

@Controller('bookings')
export class BookingsController {
  constructor(
    @Inject(BookingsService) private readonly bookingsService: BookingsService,
  ) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { ttl: 3_600_000, limit: 5 } })
  async create(@Body() body: unknown, @Req() req: Request) {
    return this.bookingsService.createBooking(body, extractClientIp(req));
  }

  @Get('status/:bookingRef')
  async getStatus(
    @Param('bookingRef') bookingRef: string,
    @Query('token') token: string | undefined,
  ) {
    return this.bookingsService.getGuestBookingStatus(bookingRef, token);
  }
}
