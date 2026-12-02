import { invalidateCatalogCache, invalidateIndicatorsCache } from '../cache/catalog.cache';
import { enqueueNotification } from './notification.queue';
import { AsyncQueue } from './queue.client';

export interface OrderCreatedJobPayload {
  orderId: string;
  orderNumber: string;
  userId: string;
  buyerName: string;
  buyerEmail: string;
  total: number;
  productIds: string[];
}

export const orderQueue = new AsyncQueue<OrderCreatedJobPayload>(
  'orders',
  async (payload) => {
    await Promise.all([
      ...payload.productIds.map((productId) => invalidateCatalogCache(productId)),
      invalidateIndicatorsCache(),
    ]);

    enqueueNotification({
      type: 'ORDER_CREATED',
      recipientEmail: payload.buyerEmail,
      recipientName: payload.buyerName,
      referenceId: payload.orderNumber,
      summary: `Pedido ${payload.orderNumber} confirmado no valor de R$ ${payload.total.toFixed(2)}.`,
    });
  },
);

export function enqueueOrderCreated(payload: OrderCreatedJobPayload) {
  return orderQueue.enqueue(payload);
}
