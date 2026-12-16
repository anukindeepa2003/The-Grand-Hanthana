import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationsService } from './notifications.service';

function makeSetting(overrides: Record<string, unknown> = {}) {
  return {
    id: 'default',
    propertyName: 'The Grand Hanthana',
    whatsappNumber: '+94 71 023 2344',
    email: 'info@grandhanthana.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    pendingHoldHours: 24,
    whatsappConfirmTemplate:
      'Ayubowan {{guestName}}! Confirmed {{bookingRef}} ({{checkInDate}} to {{checkOutDate}}). Total: {{totalFormatted}}.',
    whatsappDeclineTemplate:
      'Ayubowan {{guestName}}, sorry we cannot confirm {{bookingRef}} for {{checkInDate}} to {{checkOutDate}}.',
    whatsappGuestInquiryTemplate:
      'Ayubowan team! Regarding {{bookingRef}} ({{checkInDate}} to {{checkOutDate}}, {{nights}} nights) for {{roomSummary}}.',
    emailBookingReceivedSubject:
      'Booking Request Received — {{bookingRef}} | {{propertyName}}',
    emailBookingReceivedBody:
      'Hello {{guestName}}, ref {{bookingRef}}, room {{roomSummary}}, rooms {{roomsSummary}}, {{checkInDate}} to {{checkOutDate}} ({{nights}} nights), total {{totalFormatted}}, hold {{holdHours}}h, status {{statusUrl}}, wa {{whatsappNumber}}.',
    emailBookingApprovedSubject: 'Reservation Confirmed — {{bookingRef}}',
    emailBookingApprovedBody:
      'Confirmed {{guestName}} {{bookingRef}} check-in {{checkInDate}} at {{checkInTime}} total {{totalFormatted}} status {{statusUrl}}',
    emailBookingDeclinedSubject: 'Update on Booking — {{bookingRef}}',
    emailBookingDeclinedBody:
      'Sorry {{guestName}} {{bookingRef}} {{checkInDate}} to {{checkOutDate}}. {{declineReason}}',
    ...overrides,
  };
}

describe('NotificationsService', () => {
  let prisma: {
    siteSetting: { findUnique: ReturnType<typeof vi.fn> };
  };
  let envValues: Record<string, string | undefined>;
  let configService: ConfigService;
  let sendMailMock: ReturnType<typeof vi.fn>;
  let createTransportSpy: {
    mockRestore: () => void;
  };

  beforeEach(() => {
    prisma = {
      siteSetting: {
        findUnique: vi.fn().mockResolvedValue(makeSetting()),
      },
    };
    envValues = {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_USER: 'reservations@grandhanthana.com',
      SMTP_PASS: 'secret-pass',
      SMTP_FROM: '"The Grand Hanthana" <reservations@grandhanthana.com>',
    };
    configService = {
      get: vi.fn((key: string) => envValues[key]),
    } as unknown as ConfigService;

    sendMailMock = vi.fn().mockResolvedValue({ messageId: 'msg-1' });
    createTransportSpy = vi
      .spyOn(nodemailer, 'createTransport')
      .mockReturnValue({
        sendMail: sendMailMock,
      } as unknown as ReturnType<typeof nodemailer.createTransport>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders SiteSetting email templates cleanly and sends RECEIVED_GUEST via SMTP', async () => {
    const service = new NotificationsService(
      prisma as unknown as PrismaService,
      configService,
    );

    const result = await service.sendBookingEmail('RECEIVED_GUEST', {
      bookingRef: 'GH-2026-4F9A',
      guestName: 'Elena Vance',
      guestEmail: 'elena@example.com',
      roomSummary: '1x Grand Deluxe Family Suite',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      nights: 2,
      totalFormatted: 'USD 260.00',
      statusUrl: 'http://localhost:3000/booking/GH-2026-4F9A?token=abc',
      holdHours: 24,
    });

    expect(result).toEqual({ sent: true });
    expect(createTransportSpy).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'elena@example.com',
        from: '"The Grand Hanthana" <reservations@grandhanthana.com>',
        subject: 'Booking Request Received — GH-2026-4F9A | The Grand Hanthana',
        text: 'Hello Elena Vance, ref GH-2026-4F9A, room 1x Grand Deluxe Family Suite, rooms 1x Grand Deluxe Family Suite, 2026-12-20 to 2026-12-22 (2 nights), total USD 260.00, hold 24h, status http://localhost:3000/booking/GH-2026-4F9A?token=abc, wa +94 71 023 2344.',
      }),
    );
  });

  it('routes RECEIVED_STAFF emails to SiteSetting.email', async () => {
    const service = new NotificationsService(
      prisma as unknown as PrismaService,
      configService,
    );

    const result = await service.sendBookingEmail('RECEIVED_STAFF', {
      bookingRef: 'GH-2026-4F9A',
      guestName: 'Elena Vance',
      guestEmail: 'elena@example.com',
      guestWhatsapp: '+447700900123',
      roomSummary: '1x Grand Deluxe Family Suite',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      nights: 2,
      totalFormatted: 'USD 260.00',
      statusUrl: 'http://localhost:3000/booking/GH-2026-4F9A?token=abc',
    });

    expect(result).toEqual({ sent: true });
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'info@grandhanthana.com',
        subject: expect.stringContaining('GH-2026-4F9A'),
        text: expect.stringContaining('Elena Vance'),
      }),
    );
  });

  it('degrades gracefully when SMTP_HOST is absent without throwing', async () => {
    envValues.SMTP_HOST = '';
    const originalHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;

    try {
      const service = new NotificationsService(
        prisma as unknown as PrismaService,
        configService,
      );

      const result = await service.sendBookingEmail('APPROVED', {
        bookingRef: 'GH-2026-4F9A',
        guestName: 'Elena Vance',
        guestEmail: 'elena@example.com',
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-22',
        nights: 2,
        totalFormatted: 'USD 260.00',
      });

      expect(result).toEqual({ sent: false, error: 'SMTP not configured' });
      expect(createTransportSpy).not.toHaveBeenCalled();
    } finally {
      if (originalHost !== undefined) {
        process.env.SMTP_HOST = originalHost;
      }
    }
  });

  it('catches SMTP transport errors and returns { sent: false, error } without throwing', async () => {
    sendMailMock.mockRejectedValueOnce(new Error('ECONNREFUSED smtp:587'));
    const service = new NotificationsService(
      prisma as unknown as PrismaService,
      configService,
    );

    const result = await service.sendBookingEmail('DECLINED', {
      bookingRef: 'GH-2026-4F9A',
      guestName: 'Elena Vance',
      guestEmail: 'elena@example.com',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      nights: 2,
      declineReason: 'Fully booked',
    });

    expect(result.sent).toBe(false);
    expect(result.error).toContain('ECONNREFUSED');
  });

  it('builds wa.me URLs targeting guest for confirm/decline and hotel number for guestInquiry', async () => {
    const service = new NotificationsService(
      prisma as unknown as PrismaService,
      configService,
    );

    const bookingContext = {
      bookingRef: 'GH-2026-4F9A',
      guestName: 'Amal Perera',
      guestWhatsapp: '+94 77 555 0101',
      roomSummary: 'Deluxe Double #1',
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22',
      nights: 2,
      totalFormatted: 'LKR 44,000',
      statusUrl: 'http://localhost:3000/booking/GH-2026-4F9A?token=tok',
    };

    const confirmUrl = await service.buildBookingWhatsAppLink(
      bookingContext,
      'confirm',
    );
    expect(confirmUrl.startsWith('https://wa.me/94775550101?text=')).toBe(true);
    const confirmText = decodeURIComponent(confirmUrl.split('?text=')[1]);
    expect(confirmText).toContain('GH-2026-4F9A');
    expect(confirmText).toContain('2026-12-20');
    expect(confirmText).toContain('LKR 44,000');

    const declineUrl = await service.buildBookingWhatsAppLink(
      bookingContext,
      'decline',
    );
    expect(declineUrl.startsWith('https://wa.me/94775550101?text=')).toBe(true);
    expect(decodeURIComponent(declineUrl.split('?text=')[1])).toContain(
      'GH-2026-4F9A',
    );

    const inquiryUrl = await service.buildBookingWhatsAppLink(
      bookingContext,
      'guestInquiry',
    );
    expect(inquiryUrl.startsWith('https://wa.me/94710232344?text=')).toBe(true);
    expect(decodeURIComponent(inquiryUrl.split('?text=')[1])).toContain(
      'Deluxe Double #1',
    );
  });

  it('throws NotFoundException from buildBookingWhatsAppLink when SiteSetting is missing', async () => {
    prisma.siteSetting.findUnique.mockResolvedValueOnce(null);
    const service = new NotificationsService(
      prisma as unknown as PrismaService,
      configService,
    );

    await expect(
      service.buildBookingWhatsAppLink(
        {
          bookingRef: 'GH-2026-4F9A',
          guestName: 'Amal',
          guestWhatsapp: '+94775550101',
          roomSummary: 'Deluxe',
          checkInDate: '2026-12-20',
          checkOutDate: '2026-12-22',
          nights: 2,
          totalFormatted: 'LKR 44,000',
          statusUrl: 'http://localhost:3000/booking/GH-2026-4F9A?token=tok',
        },
        'confirm',
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
