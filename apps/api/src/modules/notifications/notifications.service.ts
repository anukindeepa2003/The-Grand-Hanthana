import { buildWhatsAppUrl, renderTemplate } from '@hanthana/shared';
import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DisplayCurrency, Prisma } from '@prisma/client';
import nodemailer from 'nodemailer';
import { PrismaService } from '../../common/prisma/prisma.service';

export type BookingEmailType =
  | 'RECEIVED_GUEST'
  | 'RECEIVED_STAFF'
  | 'APPROVED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'CONFLICT_ALERT'
  | 'FALLBACK_ALERT';

export type WhatsAppTemplateKey = 'confirm' | 'decline' | 'guestInquiry';

export interface BookingNotificationContext {
  bookingRef: string;
  guestName?: string;
  guestEmail?: string;
  guestWhatsapp?: string;
  roomSummary?: string;
  roomsSummary?: string;
  mealPlanName?: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalFormatted?: string;
  statusUrl?: string;
  holdHours?: number;
  holdExpiresAt?: Date | string | null;
  declineReason?: string;
  arrivalTimeNote?: string | null;
  specialRequests?: string | null;
  alertDetails?: string;
  channelName?: string;
  unitCode?: string;
}

export interface WhatsAppBookingContext {
  bookingRef: string;
  guestName: string;
  guestWhatsapp: string;
  roomSummary: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalFormatted: string;
  statusUrl: string;
}

export interface EmailSendResult {
  sent: boolean;
  error?: string;
}

export interface NotificationConfigReader {
  get(key: string): string | undefined;
}

export function formatBookingTotal(
  amount: number | string | Prisma.Decimal,
  currency: DisplayCurrency,
): string {
  const num = Number(amount);
  if (currency === 'LKR') {
    const formatted = Number.isInteger(num)
      ? num.toLocaleString('en-US')
      : num.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
    return `LKR ${formatted}`;
  }
  return `USD ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildRoomSummaryFromAllocations(
  allocations: Array<{
    roomCategoryId?: string;
    roomCategory?: { name: string } | null;
    roomUnit?: { displayName: string } | null;
  }>,
): string {
  const counts = new Map<string, { name: string; count: number }>();
  for (const alloc of allocations) {
    const name =
      alloc.roomCategory?.name ?? alloc.roomUnit?.displayName ?? 'Room';
    const key = `${alloc.roomCategoryId ?? ''}:${name}`;
    const entry = counts.get(key);
    if (entry) {
      entry.count += 1;
    } else {
      counts.set(key, { name, count: 1 });
    }
  }
  return Array.from(counts.values())
    .map((entry) => `${entry.count}x ${entry.name}`)
    .join(', ');
}

export function formatHoldExpiresAt(
  value: Date | string | null | undefined,
  timezone: string,
): string {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(ConfigService)
    private readonly configService?: NotificationConfigReader,
  ) {}

  private readEnv(key: string): string | undefined {
    const raw = this.configService?.get(key) ?? process.env[key];
    if (typeof raw !== 'string') {
      return undefined;
    }
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  async sendBookingEmail(
    type: BookingEmailType,
    context: BookingNotificationContext,
  ): Promise<EmailSendResult> {
    const smtpHost = this.readEnv('SMTP_HOST');
    if (!smtpHost) {
      this.logger.warn(
        `Skipping ${type} email for ${context.bookingRef}: SMTP_HOST is not configured`,
      );
      return { sent: false, error: 'SMTP not configured' };
    }

    try {
      const setting = await this.prisma.siteSetting.findUnique({
        where: { id: 'default' },
      });
      if (!setting) {
        return { sent: false, error: 'Site settings not initialized' };
      }

      const smtpPortRaw = this.readEnv('SMTP_PORT');
      const smtpPort = smtpPortRaw ? Number(smtpPortRaw) : 587;
      const smtpUser = this.readEnv('SMTP_USER');
      const smtpPass = this.readEnv('SMTP_PASS');
      const smtpFrom =
        this.readEnv('SMTP_FROM') ??
        (setting.email ? `"${setting.propertyName}" <${setting.email}>` : undefined) ??
        smtpUser;

      const roomSummary = context.roomsSummary ?? context.roomSummary ?? '';
      const vars: Record<string, string | number> = {
        bookingRef: context.bookingRef,
        guestName: context.guestName ?? 'Guest',
        guestEmail: context.guestEmail ?? '',
        guestWhatsapp: context.guestWhatsapp ?? '',
        roomSummary,
        roomsSummary: roomSummary,
        mealPlanName: context.mealPlanName ?? 'Standard',
        checkInDate: context.checkInDate,
        checkOutDate: context.checkOutDate,
        nights: context.nights,
        totalFormatted: context.totalFormatted ?? '',
        statusUrl: context.statusUrl ?? '',
        holdHours: context.holdHours ?? setting.pendingHoldHours,
        holdExpiresAt: formatHoldExpiresAt(
          context.holdExpiresAt,
          setting.timezone,
        ),
        propertyName: setting.propertyName,
        whatsappNumber: setting.whatsappNumber,
        checkInTime: setting.checkInTime,
        checkOutTime: setting.checkOutTime,
        declineReason: context.declineReason ?? '',
      };

      const resolved = this.resolveEmailPayload(type, context, setting, vars);
      if (!resolved.to) {
        return { sent: false, error: `Missing recipient for ${type} email` };
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 587,
        secure: smtpPort === 465,
        ...(smtpUser
          ? {
              auth: {
                user: smtpUser,
                pass: smtpPass ?? '',
              },
            }
          : {}),
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10000,
      });

      await transporter.sendMail({
        from: smtpFrom,
        to: resolved.to,
        subject: resolved.subject,
        text: resolved.text,
      });

      return { sent: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed sending ${type} email for ${context.bookingRef}: ${message}`,
      );
      return { sent: false, error: message };
    }
  }

  private resolveEmailPayload(
    type: BookingEmailType,
    context: BookingNotificationContext,
    setting: {
      propertyName: string;
      email: string;
      whatsappNumber: string;
      emailBookingReceivedSubject: string;
      emailBookingReceivedBody: string;
      emailBookingApprovedSubject: string;
      emailBookingApprovedBody: string;
      emailBookingDeclinedSubject: string;
      emailBookingDeclinedBody: string;
    },
    vars: Record<string, string | number>,
  ): { to: string | undefined; subject: string; text: string } {
    const guestEmail = context.guestEmail?.trim() || undefined;
    const staffEmail = setting.email?.trim() || this.readEnv('SMTP_USER');

    switch (type) {
      case 'RECEIVED_GUEST':
        return {
          to: guestEmail,
          subject: renderTemplate(setting.emailBookingReceivedSubject, vars),
          text: renderTemplate(setting.emailBookingReceivedBody, vars),
        };
      case 'APPROVED':
        return {
          to: guestEmail,
          subject: renderTemplate(setting.emailBookingApprovedSubject, vars),
          text: renderTemplate(setting.emailBookingApprovedBody, vars),
        };
      case 'DECLINED':
        return {
          to: guestEmail,
          subject: renderTemplate(setting.emailBookingDeclinedSubject, vars),
          text: renderTemplate(setting.emailBookingDeclinedBody, vars),
        };
      case 'EXPIRED':
        return {
          to: guestEmail,
          subject: `Provisional Hold Expired — ${context.bookingRef} | ${setting.propertyName}`,
          text: [
            `Ayubowan ${vars.guestName},`,
            '',
            `Your provisional room hold for ${context.bookingRef} (${context.checkInDate} to ${context.checkOutDate}, ${context.nights} nights) has expired after ${vars.holdHours} hours and the held rooms have been released.`,
            '',
            `If you would still like to stay with us, please reach us on WhatsApp (${setting.whatsappNumber}) or reply to ${setting.email} and our team will gladly assist.`,
            '',
            `Warm regards,`,
            setting.propertyName,
          ].join('\n'),
        };
      case 'RECEIVED_STAFF':
        return {
          to: staffEmail,
          subject: `New Booking Request — ${context.bookingRef} (${vars.guestName})`,
          text: [
            `New provisional direct booking request received:`,
            '',
            `Reference: ${context.bookingRef}`,
            `Guest: ${vars.guestName}`,
            `Email: ${vars.guestEmail || 'N/A'}`,
            `WhatsApp: ${vars.guestWhatsapp || 'N/A'}`,
            `Check-in: ${context.checkInDate}`,
            `Check-out: ${context.checkOutDate} (${context.nights} nights)`,
            `Rooms: ${vars.roomSummary}`,
            `Meal Plan: ${vars.mealPlanName}`,
            `Total: ${vars.totalFormatted}`,
            `Hold Expires: ${vars.holdExpiresAt || `${vars.holdHours}h`}`,
            ...(context.arrivalTimeNote
              ? [`Arrival Note: ${context.arrivalTimeNote}`]
              : []),
            ...(context.specialRequests
              ? [`Special Requests: ${context.specialRequests}`]
              : []),
            ...(context.statusUrl ? [`Status URL: ${context.statusUrl}`] : []),
          ].join('\n'),
        };
      case 'CONFLICT_ALERT':
        return {
          to: staffEmail,
          subject: `[URGENT] Calendar Sync Conflict — ${context.bookingRef} | ${setting.propertyName}`,
          text: [
            `A calendar sync conflict was detected and requires manual staff resolution.`,
            '',
            `Booking Reference: ${context.bookingRef}`,
            ...(context.unitCode ? [`Room Unit: ${context.unitCode}`] : []),
            ...(context.channelName ? [`Channel: ${context.channelName}`] : []),
            `Dates: ${context.checkInDate} to ${context.checkOutDate}`,
            ...(context.alertDetails ? [`Details: ${context.alertDetails}`] : []),
          ].join('\n'),
        };
      case 'FALLBACK_ALERT':
        return {
          to: staffEmail,
          subject: `[ALERT] Direct Booking Auto-Paused — ${context.unitCode ?? context.bookingRef} | ${setting.propertyName}`,
          text: [
            `Automatic iCal sync encountered repeated failures and paused direct booking for the affected unit.`,
            '',
            ...(context.unitCode ? [`Room Unit: ${context.unitCode}`] : []),
            ...(context.channelName ? [`Channel: ${context.channelName}`] : []),
            ...(context.alertDetails ? [`Details: ${context.alertDetails}`] : []),
          ].join('\n'),
        };
    }
  }

  async buildBookingWhatsAppLink(
    booking: WhatsAppBookingContext,
    templateKey: WhatsAppTemplateKey,
  ): Promise<string> {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { id: 'default' },
    });
    if (!setting) {
      throw new NotFoundException('Site settings not initialized');
    }

    const vars: Record<string, string | number> = {
      bookingRef: booking.bookingRef,
      guestName: booking.guestName,
      roomSummary: booking.roomSummary,
      roomsSummary: booking.roomSummary,
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      nights: booking.nights,
      totalFormatted: booking.totalFormatted,
      statusUrl: booking.statusUrl,
      holdHours: setting.pendingHoldHours,
      propertyName: setting.propertyName,
      whatsappNumber: setting.whatsappNumber,
      checkInTime: setting.checkInTime,
      checkOutTime: setting.checkOutTime,
    };

    if (templateKey === 'confirm') {
      const text = renderTemplate(setting.whatsappConfirmTemplate, vars);
      return buildWhatsAppUrl(booking.guestWhatsapp, text);
    }

    if (templateKey === 'decline') {
      const text = renderTemplate(setting.whatsappDeclineTemplate, vars);
      return buildWhatsAppUrl(booking.guestWhatsapp, text);
    }

    const text = renderTemplate(setting.whatsappGuestInquiryTemplate, vars);
    return buildWhatsAppUrl(setting.whatsappNumber, text);
  }
}
