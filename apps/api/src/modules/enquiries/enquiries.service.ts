import { CreateEnquirySchema } from '@hanthana/shared';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EnquiryStatus } from '@prisma/client';
import { z } from 'zod';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';

const EnquiryListQuerySchema = z.object({
  status: z.enum(['NEW', 'REPLIED', 'ARCHIVED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const UpdateEnquirySchema = z
  .object({
    status: z.enum(['NEW', 'REPLIED', 'ARCHIVED']).optional(),
    adminNotes: z.string().trim().max(4000).nullable().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.adminNotes !== undefined,
    { message: 'At least one field must be provided' },
  );

export interface EnquiryListParams {
  status?: EnquiryStatus;
  page?: number;
  limit?: number;
}

@Injectable()
export class EnquiriesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
  ) {}

  async create(input: unknown) {
    const parsed = CreateEnquirySchema.safeParse(input);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      throw new BadRequestException({
        message: flattened.formErrors[0] ?? 'Validation failed',
        errors: flattened.fieldErrors,
      });
    }

    const { fullName, email, phone, subject, message } = parsed.data;
    return this.prisma.enquiry.create({
      data: {
        fullName,
        email: email.toLowerCase(),
        phone: phone && phone.length > 0 ? phone : null,
        subject,
        message,
        status: 'NEW',
      },
    });
  }

  async list(query: unknown) {
    const parsed = EnquiryListQuerySchema.safeParse(query ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { status, page, limit } = parsed.data;
    const where = status ? { status } : undefined;

    const [items, total] = await Promise.all([
      this.prisma.enquiry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.enquiry.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async update(
    id: string,
    input: unknown,
    actorId?: string,
    ipAddress?: string,
  ) {
    const parsed = UpdateEnquirySchema.safeParse(input);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      throw new BadRequestException({
        message: flattened.formErrors[0] ?? 'Validation failed',
        errors: flattened.fieldErrors,
      });
    }

    const existing = await this.prisma.enquiry.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Enquiry not found');
    }

    const updated = await this.prisma.enquiry.update({
      where: { id },
      data: parsed.data,
    });

    await this.auditLog.record({
      userId: actorId,
      action: 'ENQUIRY_UPDATED',
      entityType: 'Enquiry',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    return updated;
  }
}
