import { NextFunction, Request, Response } from 'express';
import { performance } from 'node:perf_hooks';

export interface HttpMetrics {
  windowSeconds: number;
  totalRequests: number;
  serverErrors: number;
  errorRatePercent: number;
  p95LatencyMs: number | null;
}

interface HttpSample {
  timestamp: number;
  durationMs: number;
  statusCode: number;
}

const WINDOW_MS = 5 * 60 * 1000;
const MAX_SAMPLES = 10_000;

export class HttpMetricsCollector {
  private readonly samples: HttpSample[] = [];

  record(sample: HttpSample): void {
    this.samples.push(sample);
    this.prune(sample.timestamp);
    if (this.samples.length > MAX_SAMPLES) {
      this.samples.splice(0, this.samples.length - MAX_SAMPLES);
    }
  }

  getMetrics(now = Date.now()): HttpMetrics {
    this.prune(now);
    const latencies = this.samples
      .map((sample) => sample.durationMs)
      .sort((first, second) => first - second);
    const serverErrors = this.samples.filter((sample) => sample.statusCode >= 500).length;
    const totalRequests = this.samples.length;

    return {
      windowSeconds: WINDOW_MS / 1000,
      totalRequests,
      serverErrors,
      errorRatePercent: totalRequests === 0 ? 0 : (serverErrors / totalRequests) * 100,
      p95LatencyMs: latencies.length === 0
        ? null
        : latencies[Math.ceil(latencies.length * 0.95) - 1],
    };
  }

  private prune(now: number): void {
    while (this.samples.length > 0 && now - this.samples[0].timestamp > WINDOW_MS) {
      this.samples.shift();
    }
  }
}

export const httpMetricsCollector = new HttpMetricsCollector();

export function collectHttpMetrics(_req: Request, res: Response, next: NextFunction): void {
  const startedAt = performance.now();
  res.once('finish', () => {
    httpMetricsCollector.record({
      timestamp: Date.now(),
      durationMs: performance.now() - startedAt,
      statusCode: res.statusCode,
    });
  });
  next();
}
