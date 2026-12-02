import { prisma } from '../config/database';

export const avaliacoesRepository = {
  findByProduct(productId?: string) {
    return prisma.review.findMany({
      where: productId ? { productId } : undefined,
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  upsert(userId: string, productId: string, rating: number, comment: string) {
    return prisma.review.upsert({
      where: { userId_productId: { userId, productId } },
      update: { rating, comment },
      create: { userId, productId, rating, comment },
      include: { user: { select: { id: true, name: true } } },
    });
  },
};
