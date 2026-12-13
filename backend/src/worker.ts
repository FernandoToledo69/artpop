import 'dotenv/config';
import { prisma } from './config/database';
import { imageProcessingQueue } from './jobs/processImages.job';
import { startIndicatorsJob, stopIndicatorsJob } from './jobs/updateIndicators.job';
import { notificationQueue } from './queues/notification.queue';
import { orderQueue } from './queues/order.queue';
import { logger } from './utils/logger';
import { startContainerMemoryMonitor } from './utils/system-metrics';

async function startWorker() {
  await prisma.$connect();
  const stopMemoryMonitor = startContainerMemoryMonitor('worker');
  orderQueue.startConsumer();
  notificationQueue.startConsumer();
  imageProcessingQueue.startConsumer();
  startIndicatorsJob();
  logger.info('Artpop worker consumidor independente iniciado');

  const shutdown = async () => {
    stopMemoryMonitor();
    orderQueue.stopConsumer();
    notificationQueue.stopConsumer();
    imageProcessingQueue.stopConsumer();
    stopIndicatorsJob();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

startWorker().catch(async (error) => {
  logger.error('Falha ao iniciar worker independente', { error: error instanceof Error ? error.message : String(error) });
  await prisma.$disconnect();
  process.exit(1);
});
