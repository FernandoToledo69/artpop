import { OrderStatus } from '@prisma/client';
import { prisma } from '../config/database';

export const pedidosRepository = {
  findOrders(userId?: string) {
    return prisma.order.findMany({
      where: userId ? { userId } : {},
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  findAllForAdmin() {
    return prisma.order.findMany({
      include: { items: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  findByArtisanId(artisanId: string) {
    return prisma.order.findMany({
      where: { items: { some: { product: { artisanId } } } },
      include: { items: { where: { product: { artisanId } } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  findByIdWithItems(id: string) {
    return prisma.order.findUnique({ where: { id }, include: { items: true } });
  },

  countArtisanProductsInOrder(productIds: string[], artisanId?: string) {
    return prisma.product.count({
      where: { id: { in: productIds }, artisanId },
    });
  },

  updateStatus(id: string, status: OrderStatus) {
    return prisma.order.update({
      where: { id },
      data: { status },
      include: { items: true },
    });
  },
};
