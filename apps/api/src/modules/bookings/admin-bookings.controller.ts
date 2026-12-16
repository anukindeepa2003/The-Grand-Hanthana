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
import { BookingsService } from './bookings.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'STAFF')
export class AdminBookingsController {
  constructor(
    @Inject(BookingsService) private readonly bookingsService: BookingsService,
  ) {}

  @Get('bookings')
  async listBookings(@Query() query: unknown) {
    return this.bookingsService.listAdminBookings(query);
  }

  @Post('bookings/manual')
  async createManualBooking(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.createManualBooking(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Get('bookings/:id')
  async getBooking(@Param('id') id: string) {
    return this.bookingsService.getAdminBookingById(id);
  }

  @Post('bookings/:id/approve')
  @HttpCode(HttpStatus.OK)
  async approveBooking(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.approveBooking(
      id,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('bookings/:id/decline')
  @HttpCode(HttpStatus.OK)
  async declineBooking(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.declineBooking(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Post('bookings/:id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelBooking(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.cancelBooking(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Patch('bookings/:id')
  async updateBooking(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.updateAdminBooking(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Get('blocks')
  async listBlocks(@Query() query: unknown) {
    return this.bookingsService.listAdminBlocks(query);
  }

  @Post('blocks')
  async createManualBlock(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.createManualBlock(
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Delete('blocks/:id')
  async deleteManualBlock(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.bookingsService.deleteManualBlock(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  @Post('blocks/:id/promote')
  async promoteBlock(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingsService.promoteBlockToBooking(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
  }

  @Get('guests')
  async listGuests(@Query() query: unknown) {
    return this.bookingsService.listAdminGuests(query);
  }

  @Get('guests/:id')
  async getGuest(@Param('id') id: string) {
    return this.bookingsService.getAdminGuestById(id);
  }
}
