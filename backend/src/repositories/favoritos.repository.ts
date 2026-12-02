import { prisma } from '../config/database';

export const favoritosRepository = {
  findProductIdsByUser(userId: string) {
    return prisma.favorite.findMany({
      where: { userId },
      select: { productId: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  findUnique(userId: string, productId: string) {
    return prisma.favorite.findUnique({
      where: { userId_productId: { userId, productId } },
    });
  },

  create(userId: string, productId: string) {
    return prisma.favorite.create({ data: { userId, productId } });
  },

  deleteById(id: string) {
    return prisma.favorite.delete({ where: { id } });
  },
};
