import { queueConfig } from '../config/queue';

export interface QueueJob<T> {
  id: string;
  payload: T;
  attempts: number;
  enqueuedAt: number;
}

export interface QueueMetrics {
  name: string;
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

  constructor(
    private readonly name: string,
    private readonly handler: JobHandler<T>,
  ) {}

  enqueue(payload: T): QueueJob<T> {
    const job: QueueJob<T> = {
      id: `${this.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      payload,
      attempts: 0,
      enqueuedAt: Date.now(),
    };
    this.items.push(job);
    this.enqueuedCount += 1;
    this.schedule();
    return job;
  }

  getMetrics(): QueueMetrics {
    return {
      name: this.name,
      enqueued: this.enqueuedCount,
      processed: this.processedCount,
      failed: this.failedCount,
      pending: this.items.length,
    };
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
        this.processedCount += 1;
        return;
      } catch (error) {
        if (job.attempts > queueConfig.maxRetries) {
          this.failedCount += 1;
          console.error(`[Queue:${this.name}] Job ${job.id} falhou após ${job.attempts} tentativa(s):`, error);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, queueConfig.retryDelayMs));
      }
    }
  }
}
