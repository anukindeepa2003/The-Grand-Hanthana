import {
  Inject,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import { AuditLogService } from '../../common/audit/audit-log.service';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  type AuthUser,
  type JwtPayload,
  REFRESH_TOKEN_TTL_SECONDS,
} from '../../common/auth/auth-cookies';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthSessionResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function toAuthUser(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwtService: JwtService,
    @Inject(ConfigService) private readonly configService: ConfigService,
    @Inject(AuditLogService) private readonly auditLog: AuditLogService,
  ) {}

  private getSecret(key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET'): string {
    const value = this.configService.get<string>(key) ?? process.env[key];
    if (!value || value.trim().length === 0) {
      throw new InternalServerErrorException(`${key} is not configured`);
    }
    return value;
  }

  private async issueTokenPair(user: AuthUser): Promise<{
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
  }> {
    const accessSecret = this.getSecret('JWT_ACCESS_SECRET');
    const refreshSecret = this.getSecret('JWT_REFRESH_SECRET');

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      type: 'access',
    };

    const refreshPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      type: 'refresh',
      jti: randomUUID(),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: accessSecret,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: refreshSecret,
        expiresIn: REFRESH_TOKEN_TTL_SECONDS,
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      refreshExpiresAt: new Date(
        Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000,
      ),
    };
  }

  async login(
    input: LoginInput,
    meta?: RequestMeta,
  ): Promise<AuthSessionResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(user.passwordHash, input.password);
    } catch {
      passwordMatches = false;
    }

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const authUser = toAuthUser(user);
    const { accessToken, refreshToken, refreshExpiresAt } =
      await this.issueTokenPair(authUser);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        userAgent: meta?.userAgent ?? null,
        expiresAt: refreshExpiresAt,
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.auditLog.record({
      userId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta?.ipAddress,
    });

    return {
      user: authUser,
      accessToken,
      refreshToken,
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta?: RequestMeta,
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const refreshSecret = this.getSecret('JWT_REFRESH_SECRET');
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(rawRefreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Refresh token not recognized');
    }

    const now = new Date();
    if (existing.revokedAt !== null) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (existing.expiresAt <= now) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    if (!existing.user || !existing.user.isActive) {
      throw new UnauthorizedException('User account is inactive');
    }

    const authUser = toAuthUser(existing.user);
    const { accessToken, refreshToken, refreshExpiresAt } =
      await this.issueTokenPair(authUser);
    const newTokenHash = hashToken(refreshToken);

    const rotated = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });

      if (revoked.count === 0) {
        return false;
      }

      await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: newTokenHash,
          userAgent: meta?.userAgent ?? existing.userAgent ?? null,
          expiresAt: refreshExpiresAt,
        },
      });

      return true;
    });

    if (!rotated) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    return {
      user: authUser,
      accessToken,
      refreshToken,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      return;
    }

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: hashToken(rawRefreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
