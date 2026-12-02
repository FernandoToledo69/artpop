import { prisma } from '../config/database';

export const usuariosRepository = {
  findByEmailWithArtisan(email: string) {
    return prisma.user.findUnique({ where: { email }, include: { artisan: true } });
  },

  findByIdWithArtisan(id: string) {
    return prisma.user.findUnique({ where: { id }, include: { artisan: true } });
  },

  findContactById(id: string) {
    return prisma.user.findUnique({ where: { id }, select: { name: true, email: true } });
  },

  createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    phone?: string;
    cpfHash: string | null;
    cpfLast4?: string;
    role: 'BUYER' | 'ARTISAN';
  }) {
    return prisma.user.create({
      data: {
        ...data,
        ...(data.role === 'ARTISAN' ? { artisan: { create: { name: data.name, phone: data.phone ?? '' } } } : {}),
      },
      include: { artisan: true },
    });
  },

  updateProfile(id: string, data: { name?: string; phone?: string }) {
    return prisma.user.update({
      where: { id },
      data,
      include: { artisan: true },
    });
  },

  createRefreshSession(userId: string, tokenHash: string, expiresAt: Date) {
    return prisma.refreshSession.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  findRefreshSession(tokenHash: string) {
    return prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: { include: { artisan: true } } },
    });
  },

  revokeRefreshSession(tokenHash: string) {
    return prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  rotateRefreshSession(sessionId: string, userId: string, newTokenHash: string, expiresAt: Date) {
    return prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date(), lastUsedAt: new Date() },
      });
      if (revoked.count !== 1) return false;
      await tx.refreshSession.create({
        data: { userId, tokenHash: newTokenHash, expiresAt },
      });
      return true;
    });
  },
};
