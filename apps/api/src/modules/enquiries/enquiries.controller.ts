import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { EnquiriesService } from './enquiries.service';

@Controller('enquiries')
export class EnquiriesController {
  constructor(
    @Inject(EnquiriesService)
    private readonly enquiriesService: EnquiriesService,
  ) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { ttl: 3_600_000, limit: 5 } })
  async create(@Body() body: unknown) {
    const enquiry = await this.enquiriesService.create(body);
    return { enquiry };
  }
}

@Controller('admin/enquiries')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'STAFF')
export class AdminEnquiriesController {
  constructor(
    @Inject(EnquiriesService)
    private readonly enquiriesService: EnquiriesService,
  ) {}

  @Get()
  async list(@Query() query: unknown) {
    return this.enquiriesService.list(query);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const enquiry = await this.enquiriesService.update(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { enquiry };
  }
}
