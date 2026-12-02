import { invalidateCatalogCache } from '../cache/catalog.cache';
import { calculateCouponDiscount } from '../config/coupons';
import { enqueueOrderCreated } from '../queues/order.queue';
import { artesoesRepository } from '../repositories/artesoes.repository';
import { OrderWithItems, pedidosRepository } from '../repositories/pedidos.repository';
import { usuariosRepository } from '../repositories/usuarios.repository';
import { AppError } from '../utils/AppError';

const statusMap: Record<string, 'PENDING' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'> = {
  Pendente: 'PENDING',
  Enviado: 'SHIPPED',
  Concluído: 'COMPLETED',
  Cancelado: 'CANCELLED',
};

function mapOrder(order: OrderWithItems, artisanView = false) {
  const orderSubtotal = Number(order.subtotal);
  const subtotal = artisanView
    ? order.items.reduce((total, item) => total + Number(item.price) * item.quantity, 0)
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
            deliveryTime: order.deliveryTime ?? undefined,
          }
        : undefined,
    payment: artisanView
      ? { brand: 'Cartão', last4: '' }
      : { brand: order.paymentBrand, last4: order.paymentLast4 },
    items: order.items.map((item) => ({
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
    const order = await pedidosRepository.createOrderWithStockDecrement({
      userId,
      shipping: data.shipping,
      payment: data.payment,
      computeDiscount: (subtotal) => calculateCouponDiscount(subtotal, data.couponCode),
    });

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
