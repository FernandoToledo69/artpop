import { randomBytes } from 'node:crypto';
import { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';

export type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

export interface CheckoutPersistenceInput {
  userId: string;
  shipping?: { name: string; price: number; deliveryTime: string };
  payment: { brand: 'Visa' | 'Mastercard' | 'Elo' | 'Cartão' | 'Pix'; last4: string };
  computeDiscount: (subtotal: number) => number;
}

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `PED-${timestamp}-${suffix}`;
}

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

  createOrderWithStockDecrement(input: CheckoutPersistenceInput): Promise<OrderWithItems> {
    return prisma.$transaction(
      async (tx) => {
        const cartItems = await tx.cartItem.findMany({
          where: { userId: input.userId },
          include: { product: true },
        });
        if (cartItems.length === 0) throw new AppError(400, 'O carrinho está vazio.');

        let subtotal = 0;
        for (const item of cartItems) {
          if (item.quantity > item.product.stock) {
            throw new AppError(409, `Estoque insuficiente para ${item.product.title}.`);
          }
          const updated = await tx.product.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (updated.count !== 1) throw new AppError(409, 'Estoque alterado durante o checkout.');
          subtotal += Number(item.product.price) * item.quantity;
        }

        const discount = input.computeDiscount(subtotal);
        const shippingPrice = input.shipping?.price ?? 0;

        const created = await tx.order.create({
          data: {
            number: generateOrderNumber(),
            userId: input.userId,
            subtotal,
            discount,
            shipping: shippingPrice,
            shippingName: input.shipping?.name,
            deliveryTime: input.shipping?.deliveryTime,
            paymentBrand: input.payment.brand,
            paymentLast4: input.payment.last4,
            items: {
              create: cartItems.map((item) => ({
                productId: item.productId,
                title: item.product.title,
                price: item.product.price,
                quantity: item.quantity,
              })),
            },
          },
          include: { items: true },
        });

        await tx.cartItem.deleteMany({ where: { userId: input.userId } });
        return created;
      },
      { isolationLevel: 'Serializable' },
    );
  },
};
