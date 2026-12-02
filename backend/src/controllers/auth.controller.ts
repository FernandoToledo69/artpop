import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { authService } from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { loginSchema, registerSchema } from '../validators/auth.schema';

const refreshCookieName = 'artpop_refresh';

function readRefreshToken(req: Request): string | null {
  const cookiePrefix = `${refreshCookieName}=`;
  const cookie = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookiePrefix));
  return cookie?.slice(cookiePrefix.length) || null;
}

function refreshCookieOptions() {
  const secure = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ('none' as const) : ('lax' as const),
    path: '/api/auth',
  };
}

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(refreshCookieName, token, {
    ...refreshCookieOptions(),
    expires: expiresAt,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(refreshCookieName, refreshCookieOptions());
}

export const authController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const data = registerSchema.parse(req.body);
      const session = await authService.register(data);
      setRefreshCookie(res, session.refreshToken, session.expiresAt);
      res.status(201).json(session.payload);
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const data = loginSchema.parse(req.body);
      const session = await authService.login(data.email, data.password);
      setRefreshCookie(res, session.refreshToken, session.expiresAt);
      res.json(session.payload);
    } catch (error) {
      next(error);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = readRefreshToken(req);
      if (!refreshToken) {
        clearRefreshCookie(res);
        throw new AppError(401, 'Sessão expirada. Entre novamente.');
      }

      const result = await authService.refresh(refreshToken);
      if (!result) {
        clearRefreshCookie(res);
        throw new AppError(401, 'Sessão expirada. Entre novamente.');
      }
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      clearRefreshCookie(res);
      await authService.logout(readRefreshToken(req));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
};
