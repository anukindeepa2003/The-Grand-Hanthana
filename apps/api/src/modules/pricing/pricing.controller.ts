import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { PricingService } from './pricing.service';

@Controller('bookings')
export class PricingController {
  constructor(
    @Inject(PricingService) private readonly pricingService: PricingService,
  ) {}

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  async quote(@Body() body: unknown) {
    return this.pricingService.calculateQuote(body);
  }
}
