import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { cacheClient } from './cache/redis.client';
import { cacheConfig } from './config/cache';
import { corsOptions } from './config/cors';
import { prisma } from './config/database';
import { routes } from './routes';
import { errorMiddleware } from './middlewares/error.middleware';
import { collectHttpMetrics } from './utils/http-metrics';

export const app = express();

app.use(helmet());
app.use(cors(corsOptions));
app.use(collectHttpMetrics);
app.use(express.json({ limit: '10mb' }));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const redisOk = cacheConfig.redisUrl ? await cacheClient.ping() : true;
    if (!redisOk) {
      res.status(503).json({ status: 'unavailable', database: 'ok', redis: 'error' });
      return;
    }
    res.json({
      status: 'ready',
      database: 'ok',
      redis: cacheConfig.redisUrl ? 'ok' : 'memory-fallback',
    });
  } catch {
    res.status(503).json({ status: 'unavailable', database: 'error' });
  }
});

app.use('/api', routes);
app.use(errorMiddleware);
