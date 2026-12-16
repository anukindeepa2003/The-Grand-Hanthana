import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { ReportsService } from './reports.service';

@Controller('admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'STAFF')
export class ReportsController {
  constructor(
    @Inject(ReportsService) private readonly reportsService: ReportsService,
  ) {}

  @Get('overview')
  async getOverview() {
    return this.reportsService.getOverview();
  }

  @Get('summary')
  async getSummary(@Query() query: unknown) {
    return this.reportsService.getSummary(query);
  }

  @Get('export.csv')
  async exportCsv(
    @Query() query: unknown,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, filename } = await this.reportsService.exportCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(HttpStatus.OK).send(csv);
  }
}
