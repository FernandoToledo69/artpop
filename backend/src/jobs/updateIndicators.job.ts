import { prisma } from '../config/database';
import { setCachedIndicators } from '../cache/catalog.cache';
import { queueConfig } from '../config/queue';
import { logger } from '../utils/logger';

export interface AdminIndicators {
  users: number;
  artisans: number;
  products: number;
  orders: number;
}

let timer: NodeJS.Timeout | null = null;

export async function refreshAdminIndicators(): Promise<AdminIndicators> {
  const [users, artisans, products, orders] = await Promise.all([
    prisma.user.count(),
    prisma.artisan.count(),
    prisma.product.count(),
    prisma.order.count(),
  ]);
  const indicators: AdminIndicators = { users, artisans, products, orders };
  await setCachedIndicators(indicators);
  return indicators;
}

export function startIndicatorsJob(intervalMs = queueConfig.indicatorsRefreshIntervalMs): void {
  if (timer || intervalMs <= 0) return;
  timer = setInterval(() => {
    void refreshAdminIndicators().catch((error) => {
      logger.error('Falha ao atualizar indicadores em segundo plano', { error: String(error) });
    });
  }, intervalMs);
  timer.unref();
}

export function stopIndicatorsJob(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}
