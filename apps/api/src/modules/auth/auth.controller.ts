import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  type AuthUser,
  clearAuthCookies,
  extractClientIp,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { AuthService } from './auth.service';

const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthUser }> {
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const session = await this.authService.login(parsed.data, {
      userAgent: req.headers['user-agent'],
      ipAddress: extractClientIp(req),
    });

    setAuthCookies(res, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    });

    return { user: session.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthUser }> {
    const rawRefreshToken = (
      req.cookies as Record<string, string | undefined> | undefined
    )?.[REFRESH_COOKIE_NAME];

    try {
      const session = await this.authService.refresh(rawRefreshToken, {
        userAgent: req.headers['user-agent'],
        ipAddress: extractClientIp(req),
      });

      setAuthCookies(res, {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });

      return { user: session.user };
    } catch (error) {
      clearAuthCookies(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true }> {
    const rawRefreshToken = (
      req.cookies as Record<string, string | undefined> | undefined
    )?.[REFRESH_COOKIE_NAME];

    await this.authService.logout(rawRefreshToken);
    clearAuthCookies(res);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): { user: AuthUser } {
    return { user };
  }
}
