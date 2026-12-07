import { cacheConfig } from '../config/cache';
import { queueConfig } from '../config/queue';
import { cacheClient } from '../cache/redis.client';
import { logger } from '../utils/logger';

export interface QueueJob<T> {
  id: string;
  payload: T;
  attempts: number;
  enqueuedAt: number;
}

export interface QueueMetrics {
  name: string;
  transport: 'memory' | 'redis';
  enqueued: number;
  processed: number;
  failed: number;
  pending: number;
}

type JobHandler<T> = (payload: T) => Promise<void>;

export class AsyncQueue<T> {
  private readonly items: QueueJob<T>[] = [];
  private processing = false;
  private enqueuedCount = 0;
  private processedCount = 0;
  private failedCount = 0;
  private idleResolvers: Array<() => void> = [];
  private consumerTimer: NodeJS.Timeout | null = null;
  private consuming = false;

  constructor(
    private readonly name: string,
    private readonly handler: JobHandler<T>,
  ) {}

  private get redisKey(): string {
    return `queue:${this.name}`;
  }

  private get usesRedis(): boolean {
    return Boolean(cacheConfig.redisUrl);
  }

  enqueue(payload: T): QueueJob<T> {
    const job: QueueJob<T> = {
      id: `${this.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      payload,
      attempts: 0,
      enqueuedAt: Date.now(),
    };
    if (this.usesRedis) {
      void cacheClient.rpush(this.redisKey, JSON.stringify(job))
        .then(() => this.recordRedisCounter('enqueued'))
        .catch((error) => {
          logger.error('Falha ao enfileirar job no Redis', { queue: this.name, error: String(error) });
        });
      return job;
    }

    this.enqueuedCount += 1;
    this.items.push(job);
    this.schedule();
    return job;
  }

  startConsumer(pollIntervalMs = 500): void {
    if (!this.usesRedis || this.consumerTimer) return;
    this.consumerTimer = setInterval(() => {
      void this.consumeFromRedis();
    }, pollIntervalMs);
  }

  stopConsumer(): void {
    if (!this.consumerTimer) return;
    clearInterval(this.consumerTimer);
    this.consumerTimer = null;
  }

  private async consumeFromRedis(): Promise<void> {
    if (this.consuming) return;
    this.consuming = true;
    try {
      while (true) {
        const raw = await cacheClient.lpop(this.redisKey);
        if (!raw) break;
        const job = JSON.parse(raw) as QueueJob<T>;
        await this.executeJob(job);
      }
    } catch (error) {
      logger.error('Erro no consumidor Redis', { queue: this.name, error: String(error) });
    } finally {
      this.consuming = false;
    }
  }

  async getMetrics(): Promise<QueueMetrics> {
    if (this.usesRedis) {
      const [pending, enqueued, processed, failed] = await Promise.all([
        cacheClient.llen(this.redisKey),
        cacheClient.getCounter(this.counterKey('enqueued')),
        cacheClient.getCounter(this.counterKey('processed')),
        cacheClient.getCounter(this.counterKey('failed')),
      ]);
      return { name: this.name, transport: 'redis', enqueued, processed, failed, pending };
    }

    return {
      name: this.name,
      transport: 'memory',
      enqueued: this.enqueuedCount,
      processed: this.processedCount,
      failed: this.failedCount,
      pending: this.items.length,
    };
  }

  private counterKey(metric: 'enqueued' | 'processed' | 'failed'): string {
    return `queue:metrics:${this.name}:${metric}`;
  }

  private recordRedisCounter(metric: 'enqueued' | 'processed' | 'failed'): void {
    void cacheClient.incrementCounter(this.counterKey(metric)).catch((error) => {
      logger.error('Falha ao atualizar métricas da fila', {
        queue: this.name,
        metric,
        error: String(error),
      });
    });
  }

  waitUntilIdle(): Promise<void> {
    if (!this.processing && this.items.length === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.idleResolvers.push(resolve);
    });
  }

  private schedule(): void {
    if (this.processing) return;
    this.processing = true;
    setImmediate(() => {
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    try {
      while (this.items.length > 0) {
        const job = this.items.shift()!;
        await this.executeJob(job);
      }
    } finally {
      this.processing = false;
      if (this.items.length > 0) {
        this.schedule();
      } else {
        const resolvers = this.idleResolvers.splice(0);
        for (const resolve of resolvers) resolve();
      }
    }
  }

  private async executeJob(job: QueueJob<T>): Promise<void> {
    while (job.attempts <= queueConfig.maxRetries) {
      try {
        job.attempts += 1;
        await this.handler(job.payload);
        if (this.usesRedis) {
          this.recordRedisCounter('processed');
        } else {
          this.processedCount += 1;
        }
        return;
      } catch (error) {
        if (job.attempts > queueConfig.maxRetries) {
          if (this.usesRedis) {
            this.recordRedisCounter('failed');
          } else {
            this.failedCount += 1;
          }
          logger.error('Job falhou após retentativas', {
            queue: this.name,
            jobId: job.id,
            attempts: job.attempts,
            error: String(error),
          });
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, queueConfig.retryDelayMs));
      }
    }
  }
}
