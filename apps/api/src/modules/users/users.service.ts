import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuditLogService } from '../../common/audit/audit-log.service';
import { PrismaService } from '../../common/prisma/prisma.service';

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}

export interface UpdateUserInput {
  name?: string;
  role?: UserRole;
  isActive?: boolean;
  password?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
  ) {}

  async findAll(): Promise<SafeUser[]> {
    return this.prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(
    input: CreateUserInput,
    actorId: string,
    ipAddress?: string,
  ): Promise<SafeUser> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    let created: SafeUser;
    try {
      created = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          name: input.name.trim(),
          role: input.role,
          isActive: true,
        },
        select: SAFE_USER_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A user with this email already exists');
      }
      throw error;
    }

    await this.auditLog.record({
      userId: actorId,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      after: created,
      ipAddress,
    });

    return created;
  }

  async update(
    id: string,
    input: UpdateUserInput,
    actorId: string,
    ipAddress?: string,
  ): Promise<SafeUser> {
    const data: {
      name?: string;
      role?: UserRole;
      isActive?: boolean;
      passwordHash?: string;
    } = {};

    if (input.name !== undefined) {
      data.name = input.name.trim();
    }
    if (input.role !== undefined) {
      data.role = input.role;
    }
    if (input.isActive !== undefined) {
      data.isActive = input.isActive;
    }
    if (input.password !== undefined) {
      data.passwordHash = await argon2.hash(input.password, {
        type: argon2.argon2id,
      });
    }

    const demotingOrDeactivating =
      (input.role !== undefined && input.role !== 'SUPER_ADMIN') ||
      input.isActive === false;

    const { existing, updated } = await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.user.findUnique({
          where: { id },
          select: SAFE_USER_SELECT,
        });

        if (!current) {
          throw new NotFoundException('User not found');
        }

        if (
          current.role === 'SUPER_ADMIN' &&
          current.isActive &&
          demotingOrDeactivating
        ) {
          const activeSuperAdminCount = await tx.user.count({
            where: { role: 'SUPER_ADMIN', isActive: true },
          });

          if (activeSuperAdminCount <= 1) {
            throw new BadRequestException(
              'Cannot demote or deactivate the last active SUPER_ADMIN',
            );
          }
        }

        const next = await tx.user.update({
          where: { id },
          data,
          select: SAFE_USER_SELECT,
        });

        if (input.isActive === false || input.password !== undefined) {
          await tx.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }

        return { existing: current, updated: next };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditLog.record({
      userId: actorId,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: id,
      before: existing,
      after: updated,
      ipAddress,
    });

    return updated;
  }

  async remove(
    id: string,
    actorId: string,
    ipAddress?: string,
  ): Promise<void> {
    if (id === actorId) {
      throw new BadRequestException('Cannot delete your own account');
    }

    const existing = await this.prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: SAFE_USER_SELECT,
        });

        if (!target) {
          throw new NotFoundException('User not found');
        }

        if (target.role === 'SUPER_ADMIN' && target.isActive) {
          const activeSuperAdminCount = await tx.user.count({
            where: { role: 'SUPER_ADMIN', isActive: true },
          });

          if (activeSuperAdminCount <= 1) {
            throw new BadRequestException(
              'Cannot delete the last active SUPER_ADMIN',
            );
          }
        }

        await tx.user.delete({
          where: { id },
        });

        return target;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditLog.record({
      userId: actorId,
      action: 'USER_DELETED',
      entityType: 'User',
      entityId: id,
      before: existing,
      ipAddress,
    });
  }
}
