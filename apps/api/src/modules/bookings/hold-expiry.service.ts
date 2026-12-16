import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  buildRoomSummaryFromAllocations,
  formatBookingTotal,
  NotificationsService,
} from '../notifications/notifications.service';
import { toIsoDateString } from '../rooms/rooms.service';

@Injectable()
export class HoldExpiryService {
  private readonly logger = new Logger(HoldExpiryService.name);
  private isRunning = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('*/5 * * * *')
  async handleExpiredHolds(
    now: Date = new Date(),
  ): Promise<{ skipped: boolean; expiredCount: number }> {
    if (this.isRunning) {
      return { skipped: true, expiredCount: 0 };
    }

    this.isRunning = true;
    let expiredCount = 0;

    try {
      const overdueBookings = await this.prisma.booking.findMany({
        where: {
          status: 'PENDING',
          holdExpiresAt: { lte: now },
        },
        include: {
          guest: true,
          mealPlan: true,
          allocations: {
            include: {
              roomCategory: true,
              roomUnit: true,
            },
          },
        },
      });

      for (const booking of overdueBookings) {
        try {
          const transitioned = await this.prisma.$transaction(async (tx) => {
            const updated = await tx.booking.updateMany({
              where: {
                id: booking.id,
                status: 'PENDING',
                holdExpiresAt: { lte: now },
              },
              data: {
                status: 'EXPIRED',
              },
            });

            if (updated.count === 0) {
              return false;
            }

            if (booking.promoCodeId) {
              await tx.promoCode.updateMany({
                where: {
                  id: booking.promoCodeId,
                  usedCount: { gt: 0 },
                },
                data: {
                  usedCount: { decrement: 1 },
                },
              });
            }

            return true;
          });

          if (!transitioned) {
            continue;
          }

          expiredCount += 1;

          await this.auditLog.record({
            action: 'BOOKING_HOLD_EXPIRED',
            entityType: 'Booking',
            entityId: booking.id,
            before: {
              status: 'PENDING',
              holdExpiresAt: booking.holdExpiresAt,
            },
            after: {
              status: 'EXPIRED',
            },
          });

          const roomSummary = buildRoomSummaryFromAllocations(
            booking.allocations ?? [],
          );

          const effectiveTotal =
            booking.manualPriceOverrideAmount ?? booking.totalAmount;

          await this.notifications.sendBookingEmail('EXPIRED', {
            bookingRef: booking.bookingRef,
            guestName: booking.guest?.fullName ?? 'Guest',
            guestEmail: booking.guest?.email ?? undefined,
            guestWhatsapp: booking.guest?.whatsappNumber ?? undefined,
            roomSummary,
            mealPlanName: booking.mealPlan?.name ?? 'Room Only',
            checkInDate: toIsoDateString(booking.checkInDate),
            checkOutDate: toIsoDateString(booking.checkOutDate),
            nights: booking.nights,
            totalFormatted: formatBookingTotal(
              effectiveTotal,
              booking.displayCurrency,
            ),
            holdExpiresAt: booking.holdExpiresAt,
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Failed expiring hold for booking ${booking.bookingRef}: ${message}`,
          );
        }
      }

      return { skipped: false, expiredCount };
    } finally {
      this.isRunning = false;
    }
  }
}
