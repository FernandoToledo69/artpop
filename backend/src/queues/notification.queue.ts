import { AsyncQueue } from './queue.client';
import { logger } from '../utils/logger';

export interface NotificationJobPayload {
  type: 'ORDER_CREATED' | 'ARTISAN_APPROVED';
  recipientEmail?: string;
  recipientName: string;
  referenceId: string;
  summary: string;
}

const notificationLog: Array<NotificationJobPayload & { processedAt: string }> = [];

export const notificationQueue = new AsyncQueue<NotificationJobPayload>(
  'notifications',
  async (payload) => {
    notificationLog.push({
      ...payload,
      processedAt: new Date().toISOString(),
    });
    if (notificationLog.length > 100) {
      notificationLog.shift();
    }
    logger.info('Notificação processada pela fila', {
      type: payload.type,
      recipientName: payload.recipientName,
      referenceId: payload.referenceId,
      summary: payload.summary,
    });
  },
);

export function enqueueNotification(payload: NotificationJobPayload) {
  return notificationQueue.enqueue(payload);
}

export function getRecentNotifications() {
  return [...notificationLog];
}
