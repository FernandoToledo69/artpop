import { performance } from 'node:perf_hooks';
import { cacheClient } from '../cache/redis.client';
import { cacheConfig } from '../config/cache';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';

export type DependencyStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface DependencyHealth {
  status: DependencyStatus;
  latencyMs: number | null;
}

export interface DependencyHealthSnapshot {
  database: DependencyHealth;
  redis: DependencyHealth;
  recommendations: DependencyHealth;
}

async function checkDependency(
  name: string,
  probe: () => Promise<boolean>,
): Promise<DependencyHealth> {
  const startedAt = performance.now();
  try {
    const healthy = await probe();
    return {
      status: healthy ? 'healthy' : 'unhealthy',
      latencyMs: Number((performance.now() - startedAt).toFixed(2)),
    };
  } catch (error) {
    logger.warn('Falha ao verificar dependência', { dependency: name, error: String(error) });
    return {
      status: 'unhealthy',
      latencyMs: Number((performance.now() - startedAt).toFixed(2)),
    };
  }
}

export async function getDependencyHealth(): Promise<DependencyHealthSnapshot> {
  const recommendationUrl = process.env.RECOMMENDATION_SERVICE_URL ?? 'http://127.0.0.1:3334';
  const [database, redis, recommendations] = await Promise.all([
    checkDependency('database', async () => {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    }),
    checkDependency('redis', async () => {
      if (!cacheConfig.redisUrl) return true;
      return cacheClient.ping();
    }),
    checkDependency('recommendations', async () => {
      const response = await fetch(`${recommendationUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      return response.ok;
    }),
  ]);

  if (!cacheConfig.redisUrl) redis.status = 'degraded';
  return { database, redis, recommendations };
}
