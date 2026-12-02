import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { cacheClient } from '../cache/redis.client';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { usuariosRepository } from '../repositories/usuarios.repository';
import { AppError } from '../utils/AppError';

const refreshSessionTtlMs = 30 * 24 * 60 * 60 * 1000;
const accessTokenLifetime = '15m';
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

function loginAttemptKey(email: string): string {
  return `auth:attempts:${email.toLowerCase()}`;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: 'BUYER' | 'ARTISAN' | 'ADMIN';
  cpfLast4: string | null;
  artisan: { id: string } | null;
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function publicUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.toLowerCase(),
    cpfLast4: user.cpfLast4 ?? undefined,
    artisanId: user.artisan?.id,
  };
}

export const authService = {
  async createSession(user: AuthenticatedUser) {
    const refreshToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + refreshSessionTtlMs);
    await usuariosRepository.createRefreshSession(user.id, hashRefreshToken(refreshToken), expiresAt);
    const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: accessTokenLifetime });
    return {
      refreshToken,
      expiresAt,
      payload: { token, expiresAt: expiresAt.getTime(), user: publicUser(user) },
    };
  },

  async register(data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    cpf?: string;
    role: 'buyer' | 'artisan';
  }) {
    const email = data.email.toLowerCase();
    if (await usuariosRepository.findByEmailWithArtisan(email)) {
      throw new AppError(409, 'Este e-mail já está cadastrado.');
    }

    const role = data.role === 'artisan' ? 'ARTISAN' : 'BUYER';
    const passwordHash = await bcrypt.hash(data.password, 12);
    const cpfDigits = data.cpf?.replace(/\D/g, '');
    const cpfHash = cpfDigits ? await bcrypt.hash(cpfDigits, 10) : null;

    const user = await usuariosRepository.createUser({
      name: data.name,
      email,
      passwordHash,
      phone: data.phone,
      cpfHash,
      cpfLast4: cpfDigits ? cpfDigits.slice(-4) : undefined,
      role,
    });
    return this.createSession(user);
  },

  async login(email: string, password: string) {
    const normalizedEmail = email.toLowerCase();
    const attemptKey = loginAttemptKey(normalizedEmail);
    const attempts = (await cacheClient.get<number>(attemptKey)) ?? 0;
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      throw new AppError(429, 'Muitas tentativas inválidas. Aguarde alguns minutos antes de tentar novamente.');
    }

    const user = await usuariosRepository.findByEmailWithArtisan(normalizedEmail);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await cacheClient.set(attemptKey, attempts + 1, LOGIN_LOCKOUT_MS);
      throw new AppError(401, 'E-mail ou senha inválidos.');
    }

    await cacheClient.del(attemptKey);
    return this.createSession(user);
  },

  async refresh(refreshToken: string) {
    const session = await usuariosRepository.findRefreshSession(hashRefreshToken(refreshToken));
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now) {
      return null;
    }

    await prisma.refreshSession.update({
      where: { id: session.id },
      data: { lastUsedAt: now },
    });

    const token = jwt.sign(
      { sub: session.user.id, role: session.user.role },
      env.jwtSecret,
      { expiresIn: accessTokenLifetime },
    );

    return {
      token,
      expiresAt: session.expiresAt.getTime(),
      user: publicUser(session.user),
    };
  },

  async logout(refreshToken?: string | null) {
    if (!refreshToken) return;
    await usuariosRepository.revokeRefreshSession(hashRefreshToken(refreshToken));
  },
};
