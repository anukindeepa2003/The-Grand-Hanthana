import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLogService } from '../../common/audit/audit-log.service';
import { ROLES_KEY } from '../../common/auth/roles.decorator';
import type { PrismaService } from '../../common/prisma/prisma.service';
import {
  AdminEnquiriesController,
  EnquiriesController,
} from './enquiries.controller';
import { EnquiriesService } from './enquiries.service';

describe('EnquiriesService', () => {
  let prisma: {
    enquiry: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let auditLog: { record: ReturnType<typeof vi.fn> };
  let enquiriesService: EnquiriesService;

  beforeEach(() => {
    prisma = {
      enquiry: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'enq-1',
          ...data,
          adminNotes: null,
          createdAt: new Date('2026-12-16T00:00:00Z'),
          updatedAt: new Date('2026-12-16T00:00:00Z'),
        })),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    };

    auditLog = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    enquiriesService = new EnquiriesService(
      prisma as unknown as PrismaService,
      auditLog as unknown as AuditLogService,
    );
  });

  it('rejects a filled honeypot payload with BadRequestException and does not persist', async () => {
    await expect(
      enquiriesService.create({
        fullName: 'Spam Bot',
        email: 'bot@example.com',
        subject: 'Buy SEO',
        message: 'Check out this spam link',
        honeypot: 'http://spam.example',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.enquiry.create).not.toHaveBeenCalled();
  });

  it('persists a valid enquiry with status NEW and normalized email', async () => {
    const created = await enquiriesService.create({
      fullName: 'Amaya Perera',
      email: 'AMAYA@Example.com',
      phone: '+94 77 123 4567',
      subject: 'Group retreat inquiry',
      message: 'We would like to book 3 rooms for next month.',
      honeypot: '',
    });

    expect(created.status).toBe('NEW');
    expect(created.email).toBe('amaya@example.com');
    expect(prisma.enquiry.create).toHaveBeenCalledWith({
      data: {
        fullName: 'Amaya Perera',
        email: 'amaya@example.com',
        phone: '+94 77 123 4567',
        subject: 'Group retreat inquiry',
        message: 'We would like to book 3 rooms for next month.',
        status: 'NEW',
      },
    });
  });

  it('updates enquiry status and adminNotes with AuditLog', async () => {
    const existing = {
      id: 'enq-1',
      fullName: 'Amaya Perera',
      email: 'amaya@example.com',
      phone: '+94 77 123 4567',
      subject: 'Group retreat inquiry',
      message: 'We would like to book 3 rooms for next month.',
      status: 'NEW',
      adminNotes: null,
      createdAt: new Date('2026-12-16T00:00:00Z'),
      updatedAt: new Date('2026-12-16T00:00:00Z'),
    };
    const updated = {
      ...existing,
      status: 'REPLIED',
      adminNotes: 'Replied via WhatsApp',
    };

    prisma.enquiry.findUnique.mockResolvedValue(existing);
    prisma.enquiry.update.mockResolvedValue(updated);

    const result = await enquiriesService.update(
      'enq-1',
      { status: 'REPLIED', adminNotes: 'Replied via WhatsApp' },
      'staff-1',
      '10.0.0.2',
    );

    expect(result.status).toBe('REPLIED');
    expect(auditLog.record).toHaveBeenCalledWith({
      userId: 'staff-1',
      action: 'ENQUIRY_UPDATED',
      entityType: 'Enquiry',
      entityId: 'enq-1',
      before: existing,
      after: updated,
      ipAddress: '10.0.0.2',
    });

    prisma.enquiry.findUnique.mockResolvedValue(null);
    await expect(
      enquiriesService.update('missing', { status: 'ARCHIVED' }, 'staff-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('lists enquiries filtered by status newest-first and sets RBAC + throttle metadata', async () => {
    prisma.enquiry.findMany.mockResolvedValue([{ id: 'enq-1', status: 'NEW' }]);
    prisma.enquiry.count.mockResolvedValue(1);

    const listResult = await enquiriesService.list({
      status: 'NEW',
      page: 1,
      limit: 20,
    });
    expect(listResult.items).toHaveLength(1);
    expect(prisma.enquiry.findMany).toHaveBeenCalledWith({
      where: { status: 'NEW' },
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 20,
    });

    expect(
      Reflect.getMetadata(ROLES_KEY, AdminEnquiriesController),
    ).toEqual(['SUPER_ADMIN', 'STAFF']);
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', EnquiriesController.prototype.create),
    ).toBe(5);
    expect(
      Reflect.getMetadata('THROTTLER:TTLdefault', EnquiriesController.prototype.create),
    ).toBe(3_600_000);
  });
});
