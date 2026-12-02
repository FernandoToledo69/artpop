import { prisma } from '../config/database';

export const carrinhoRepository = {
  findItemsByUserId(userId: string) {
    return prisma.cartItem.findMany({
      where: { userId },
      include: { product: { include: { artisan: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  upsertItem(userId: string, productId: string, quantity: number) {
    return prisma.cartItem.upsert({
      where: { userId_productId: { userId, productId } },
      update: { quantity },
      create: { userId, productId, quantity },
    });
  },

  removeItem(userId: string, productId: string) {
    return prisma.cartItem.deleteMany({ where: { userId, productId } });
  },

  clearUserCart(userId: string) {
    return prisma.cartItem.deleteMany({ where: { userId } });
  },
};
