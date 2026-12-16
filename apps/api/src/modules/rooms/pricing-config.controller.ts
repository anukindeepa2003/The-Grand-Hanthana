import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { PricingConfigService } from './pricing-config.service';

@Controller('pricing-config')
export class PricingConfigController {
  constructor(
    @Inject(PricingConfigService)
    private readonly pricingConfigService: PricingConfigService,
  ) {}

  @Get()
  async getPublicPricingConfig() {
    return this.pricingConfigService.getPublicPricingConfig();
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminPricingConfigController {
  constructor(
    @Inject(PricingConfigService)
    private readonly pricingConfigService: PricingConfigService,
  ) {}

  // Rate Overrides
  @Get('rate-overrides')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listRateOverrides() {
    const items = await this.pricingConfigService.listRateOverrides();
    return { items };
  }

  @Post('rate-overrides')
  @Roles('SUPER_ADMIN')
  async createRateOverride(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const rateOverride = await this.pricingConfigService.createRateOverride(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { rateOverride };
  }

  @Patch('rate-overrides/:id')
  @Roles('SUPER_ADMIN')
  async updateRateOverride(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const rateOverride = await this.pricingConfigService.updateRateOverride(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { rateOverride };
  }

  @Delete('rate-overrides/:id')
  @Roles('SUPER_ADMIN')
  async deleteRateOverride(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.pricingConfigService.deleteRateOverride(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Meal Plans
  @Get('meal-plans')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listMealPlans() {
    const items = await this.pricingConfigService.listMealPlans();
    return { items };
  }

  @Post('meal-plans')
  @Roles('SUPER_ADMIN')
  async createMealPlan(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const mealPlan = await this.pricingConfigService.createMealPlan(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { mealPlan };
  }

  @Patch('meal-plans/:id')
  @Roles('SUPER_ADMIN')
  async updateMealPlan(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const mealPlan = await this.pricingConfigService.updateMealPlan(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { mealPlan };
  }

  @Delete('meal-plans/:id')
  @Roles('SUPER_ADMIN')
  async deleteMealPlan(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.pricingConfigService.deleteMealPlan(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Extra Services
  @Get('extras')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listExtras() {
    const items = await this.pricingConfigService.listExtras();
    return { items };
  }

  @Post('extras')
  @Roles('SUPER_ADMIN')
  async createExtra(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const extra = await this.pricingConfigService.createExtra(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { extra };
  }

  @Patch('extras/:id')
  @Roles('SUPER_ADMIN')
  async updateExtra(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const extra = await this.pricingConfigService.updateExtra(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { extra };
  }

  @Delete('extras/:id')
  @Roles('SUPER_ADMIN')
  async deleteExtra(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.pricingConfigService.deleteExtra(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Promo Codes
  @Get('promo-codes')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listPromoCodes() {
    const items = await this.pricingConfigService.listPromoCodes();
    return { items };
  }

  @Post('promo-codes')
  @Roles('SUPER_ADMIN')
  async createPromoCode(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const promoCode = await this.pricingConfigService.createPromoCode(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { promoCode };
  }

  @Patch('promo-codes/:id')
  @Roles('SUPER_ADMIN')
  async updatePromoCode(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const promoCode = await this.pricingConfigService.updatePromoCode(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { promoCode };
  }

  @Delete('promo-codes/:id')
  @Roles('SUPER_ADMIN')
  async deletePromoCode(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.pricingConfigService.deletePromoCode(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }
}
