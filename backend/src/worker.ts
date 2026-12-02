import 'dotenv/config';
import { prisma } from './config/database';
import { imageProcessingQueue } from './jobs/processImages.job';
import { startIndicatorsJob, stopIndicatorsJob } from './jobs/updateIndicators.job';
import { notificationQueue } from './queues/notification.queue';
import { orderQueue } from './queues/order.queue';

async function startWorker() {
  await prisma.$connect();
  orderQueue.startConsumer();
  notificationQueue.startConsumer();
  imageProcessingQueue.startConsumer();
  startIndicatorsJob();
  console.log('Artpop worker consumidor independente iniciado.');

  const shutdown = async () => {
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
  console.error('Falha ao iniciar worker independente:', error);
  await prisma.$disconnect();
  process.exit(1);
});
