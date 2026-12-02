import 'dotenv/config';
import { app } from './app';
import { cacheConfig } from './config/cache';
import { env } from './config/env';
import { prisma } from './config/database';
import { startIndicatorsJob, stopIndicatorsJob } from './jobs/updateIndicators.job';

async function start() {
  await prisma.$connect();
  if (!cacheConfig.redisUrl) {
    startIndicatorsJob();
  }
  const server = app.listen(env.port, () => console.log(`Artpop API ouvindo na porta ${env.port}`));

  const shutdown = () => {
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
  console.error('Falha ao iniciar o backend:', error);
  await prisma.$disconnect();
  process.exit(1);
});
