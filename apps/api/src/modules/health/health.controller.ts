import { Controller, Get, Inject, Logger } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface HealthResponse {
  status: 'ok';
  db: 'connected' | 'error';
  timestamp: string;
}

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @SkipThrottle()
  async check(): Promise<HealthResponse> {
    let db: 'connected' | 'error' = 'connected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      db = 'error';
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Database health check failed: ${message}`);
    }

    return {
      status: 'ok',
      db,
      timestamp: new Date().toISOString(),
    };
  }
}
