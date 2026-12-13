import 'dotenv/config';
import { app } from './app';
import { cacheConfig } from './config/cache';
import { prisma } from './config/database';
import { env } from './config/env';
import { startIndicatorsJob, stopIndicatorsJob } from './jobs/updateIndicators.job';
import { logger } from './utils/logger';
import { startContainerMemoryMonitor } from './utils/system-metrics';

async function start() {
  await prisma.$connect();
  const stopMemoryMonitor = startContainerMemoryMonitor('backend');
  if (!cacheConfig.redisUrl) {
    startIndicatorsJob();
  }
  const server = app.listen(env.port, () => {
    logger.info('Artpop API iniciada', { port: env.port, redis: Boolean(cacheConfig.redisUrl) });
  });

  const shutdown = () => {
    stopMemoryMonitor();
    stopIndicatorsJob();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async (error) => {
  stopIndicatorsJob();
  logger.error('Falha ao iniciar o backend', { error: error instanceof Error ? error.message : String(error) });
  await prisma.$disconnect();
  process.exit(1);
});
