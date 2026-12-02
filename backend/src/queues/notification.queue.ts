import { AsyncQueue } from './queue.client';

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
    console.info(
      `[NotificationQueue] ${payload.type} para ${payload.recipientName} (ref=${payload.referenceId}): ${payload.summary}`,
    );
  },
);

export function enqueueNotification(payload: NotificationJobPayload) {
  return notificationQueue.enqueue(payload);
}

export function getRecentNotifications() {
  return [...notificationLog];
}
