import type { UserRole } from '@prisma/client';
import type { CookieOptions, Request, Response } from 'express';

export const ACCESS_COOKIE_NAME = 'gh_access';
export const REFRESH_COOKIE_NAME = 'gh_refresh';
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'STAFF';
};

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  type: 'access' | 'refresh';
  jti?: string;
}

export function buildAuthCookieOptions(
  maxAgeMs: number,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: nodeEnv === 'production',
    maxAge: maxAgeMs,
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
  nodeEnv: string | undefined = process.env.NODE_ENV,
): void {
  res.cookie(
    ACCESS_COOKIE_NAME,
    tokens.accessToken,
    buildAuthCookieOptions(ACCESS_TOKEN_TTL_SECONDS * 1000, nodeEnv),
  );
  res.cookie(
    REFRESH_COOKIE_NAME,
    tokens.refreshToken,
    buildAuthCookieOptions(REFRESH_TOKEN_TTL_SECONDS * 1000, nodeEnv),
  );
}

export function clearAuthCookies(
  res: Response,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): void {
  const clearOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: nodeEnv === 'production',
  };
  res.clearCookie(ACCESS_COOKIE_NAME, clearOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
}

export function extractClientIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0]?.trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0]?.split(',')[0]?.trim();
  }
  return req.ip;
}
