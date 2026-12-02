import { invalidateCatalogCache } from '../cache/catalog.cache';
import { prisma } from '../config/database';
import { enqueueOrderCreated } from '../queues/order.queue';
import { artesoesRepository } from '../repositories/artesoes.repository';
import { pedidosRepository } from '../repositories/pedidos.repository';
import { usuariosRepository } from '../repositories/usuarios.repository';
import { AppError } from '../utils/AppError';

const statusMap: Record<string, 'PENDING' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'> = {
  Pendente: 'PENDING',
  Enviado: 'SHIPPED',
  Concluído: 'COMPLETED',
  Cancelado: 'CANCELLED',
};

const couponDiscounts: Record<string, number> = {
  ARTPOP10: 0.1,
  BEMVINDO15: 0.15,
  FEITOAMANO20: 0.2,
  FRETEGRATIS: 0.05,
  CULTURA25: 0.25,
};

function mapOrder(order: any, artisanView = false) {
  const orderSubtotal = Number(order.subtotal);
  const subtotal = artisanView
    ? order.items.reduce((total: number, item: any) => total + Number(item.price) * item.quantity, 0)
    : orderSubtotal;
  const discount =
    artisanView && orderSubtotal > 0
      ? Math.round(((Number(order.discount) * subtotal) / orderSubtotal) * 100) / 100
      : Number(order.discount);

  return {
    id: order.id,
    number: order.number,
    createdAt: order.createdAt.toISOString(),
    status: Object.entries(statusMap).find(([, value]) => value === order.status)?.[0] ?? 'Pendente',
    total: subtotal - discount + (artisanView ? 0 : Number(order.shipping)),
    subtotal,
    discount,
    shipping:
      !artisanView && order.shippingName
        ? {
            name: order.shippingName,
            price: Number(order.shipping),
            deliveryTime: order.deliveryTime,
          }
        : undefined,
    payment: artisanView
      ? { brand: 'Cartão', last4: '' }
      : { brand: order.paymentBrand, last4: order.paymentLast4 },
    items: order.items.map((item: any) => ({
      id: item.productId,
      title: item.title,
      quantity: item.quantity,
      price: Number(item.price),
    })),
  };
}

export const pedidosService = {
  async list(userId: string, role: string) {
    const orders = await pedidosRepository.findOrders(role === 'ADMIN' ? undefined : userId);
    return orders.map((order) => mapOrder(order));
  },

  async listAllForAdmin() {
    return pedidosRepository.findAllForAdmin();
  },

  async listByArtisan(userId: string) {
    const artisan = await artesoesRepository.findByUserId(userId);
    if (!artisan) throw new AppError(404, 'Perfil de artesão não encontrado.');
    const orders = await pedidosRepository.findByArtisanId(artisan.id);
    return orders.map((order) => mapOrder(order, true));
  },

  async checkout(
    userId: string,
    data: {
      couponCode?: string;
      shipping?: { name: string; price: number; deliveryTime: string };
      payment: { brand: 'Visa' | 'Mastercard' | 'Elo' | 'Cartão' | 'Pix'; last4: string };
    },
  ) {
    const order = await prisma.$transaction(
      async (tx) => {
        const cartItems = await tx.cartItem.findMany({
          where: { userId },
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

        const couponCode = data.couponCode?.toUpperCase();
        const discount =
          couponCode && couponDiscounts[couponCode]
            ? Math.round(subtotal * couponDiscounts[couponCode] * 100) / 100
            : 0;
        const shippingPrice = data.shipping?.price ?? 0;

        const created = await tx.order.create({
          data: {
            number: `PED-${Date.now().toString().slice(-8)}`,
            userId,
            subtotal,
            discount,
            shipping: shippingPrice,
            shippingName: data.shipping?.name,
            deliveryTime: data.shipping?.deliveryTime,
            paymentBrand: data.payment.brand,
            paymentLast4: data.payment.last4,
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
        await tx.cartItem.deleteMany({ where: { userId } });
        return created;
      },
      { isolationLevel: 'Serializable' },
    );

    await Promise.all(order.items.map((item) => invalidateCatalogCache(item.productId)));

    const buyer = await usuariosRepository.findContactById(userId);
    const mappedOrder = mapOrder(order);
    enqueueOrderCreated({
      orderId: order.id,
      orderNumber: order.number,
      userId,
      buyerName: buyer?.name ?? 'Comprador',
      buyerEmail: buyer?.email ?? '',
      total: mappedOrder.total,
      productIds: order.items.map((item) => item.productId),
    });

    return mappedOrder;
  },

  async updateStatus(userId: string, role: string, orderId: string, statusLabel: string) {
    const order = await pedidosRepository.findByIdWithItems(orderId);
    if (!order) throw new AppError(404, 'Pedido não encontrado.');

    if (role === 'ARTISAN') {
      const artisan = await artesoesRepository.findByUserId(userId);
      const hasItem = await pedidosRepository.countArtisanProductsInOrder(
        order.items.map((item) => item.productId),
        artisan?.id,
      );
      if (!hasItem) throw new AppError(403, 'Este pedido não pertence ao seu catálogo.');
    }

    const updated = await pedidosRepository.updateStatus(order.id, statusMap[statusLabel]);
    return mapOrder(updated);
  },
};
