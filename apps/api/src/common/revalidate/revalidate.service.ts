import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface RevalidateConfigReader {
  get(key: string): string | undefined;
}

@Injectable()
export class RevalidateService {
  private readonly logger = new Logger(RevalidateService.name);

  constructor(
    @Optional()
    @Inject(ConfigService)
    private readonly configService?: RevalidateConfigReader,
  ) {}

  async revalidateTags(tags: string[]): Promise<void> {
    const uniqueTags = Array.from(
      new Set(tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0)),
    );
    if (uniqueTags.length === 0) {
      return;
    }

    const secret =
      this.configService?.get('REVALIDATE_SECRET') ??
      process.env.REVALIDATE_SECRET;
    if (!secret || secret.trim().length === 0) {
      this.logger.warn(
        `Skipping revalidation for [${uniqueTags.join(', ')}]: REVALIDATE_SECRET is not set`,
      );
      return;
    }

    const baseUrl = (
      this.configService?.get('INTERNAL_WEB_URL') ??
      process.env.INTERNAL_WEB_URL ??
      'http://web:3000'
    )
      .trim()
      .replace(/\/+$/, '');

    try {
      const response = await fetch(`${baseUrl}/api/revalidate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          secret,
          tags: uniqueTags,
        }),
        signal: AbortSignal.timeout(3000),
      });

      if (!response.ok) {
        this.logger.warn(
          `Revalidation endpoint returned HTTP ${response.status} for tags [${uniqueTags.join(', ')}]`,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Revalidation request failed for tags [${uniqueTags.join(', ')}]: ${message}`,
      );
    }
  }
}
