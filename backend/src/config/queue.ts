export const queueConfig = {
  maxRetries: Number(process.env.QUEUE_MAX_RETRIES ?? 2),
  retryDelayMs: Number(process.env.QUEUE_RETRY_DELAY_MS ?? 250),
  indicatorsRefreshIntervalMs: Number(process.env.INDICATORS_REFRESH_INTERVAL_MS ?? 30_000),
};
