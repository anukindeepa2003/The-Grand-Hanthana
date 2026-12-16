import { diffNights, IsoDateSchema } from '@hanthana/shared';
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { z } from 'zod';
import { parseOrThrow } from '../rooms/rooms.service';
import { AvailabilityService } from './availability.service';

const CalendarQuerySchema = z
  .object({
    from: IsoDateSchema,
    to: IsoDateSchema,
    categoryId: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.to > data.from, {
    message: 'to must be after from',
    path: ['to'],
  })
  .refine((data) => diffNights(data.from, data.to) <= 366, {
    message: 'Calendar range cannot exceed 366 days',
    path: ['to'],
  });

const StayUnitsQuerySchema = z
  .object({
    checkIn: IsoDateSchema,
    checkOut: IsoDateSchema,
  })
  .refine((data) => data.checkOut > data.checkIn, {
    message: 'checkOut must be after checkIn',
    path: ['checkOut'],
  });

@Controller('availability')
export class AvailabilityController {
  constructor(
    @Inject(AvailabilityService)
    private readonly availabilityService: AvailabilityService,
  ) {}

  @Get('calendar')
  async getCalendar(@Query() query: unknown) {
    const parsed = parseOrThrow(CalendarQuerySchema, query);
    return this.availabilityService.getCalendarAvailability(parsed);
  }

  @Get('units')
  async getUnits(@Query() query: unknown) {
    const parsed = parseOrThrow(StayUnitsQuerySchema, query);
    const categories =
      await this.availabilityService.getAvailableCategoriesForStay(parsed);
    return {
      checkIn: parsed.checkIn,
      checkOut: parsed.checkOut,
      nights: diffNights(parsed.checkIn, parsed.checkOut),
      categories,
    };
  }
}
