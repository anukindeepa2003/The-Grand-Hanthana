import { createHash } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface ApiKeyPrincipal {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
}

export type AuthenticatedApiKeyRequest = Request & {
  apiKey?: ApiKeyPrincipal;
};

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedApiKeyRequest>();
    const rawKey = this.extractApiKey(request);

    if (!rawKey) {
      throw new UnauthorizedException('API key is required');
    }

    const keyHash = createHash('sha256').update(rawKey, 'utf8').digest('hex');
    const apiKeyRecord = await this.prisma.apiKey.findUnique({
      where: { keyHash },
    });

    if (!apiKeyRecord || apiKeyRecord.revokedAt !== null) {
      throw new UnauthorizedException('Invalid or revoked API key');
    }

    await this.prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    const scopes = Array.isArray(apiKeyRecord.scopesJson)
      ? apiKeyRecord.scopesJson.filter(
          (item): item is string => typeof item === 'string',
        )
      : [];

    request.apiKey = {
      id: apiKeyRecord.id,
      name: apiKeyRecord.name,
      keyPrefix: apiKeyRecord.keyPrefix,
      scopes,
    };

    return true;
  }

  private extractApiKey(request: Request): string | undefined {
    const headerKey = request.headers['x-api-key'];
    const rawXApiKey = Array.isArray(headerKey) ? headerKey[0] : headerKey;
    if (typeof rawXApiKey === 'string' && rawXApiKey.trim().length > 0) {
      return rawXApiKey.trim();
    }

    const authHeader = request.headers.authorization;
    if (typeof authHeader === 'string') {
      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (match && match[1].trim().length > 0) {
        return match[1].trim();
      }
    }

    return undefined;
  }
}
