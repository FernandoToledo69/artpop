export const cacheConfig = {
  enabled: process.env.CACHE_ENABLED !== 'false',
  redisUrl: process.env.REDIS_URL?.trim() || '',
  catalogTtlMs: Number(process.env.CACHE_CATALOG_TTL_MS ?? 60_000),
  productTtlMs: Number(process.env.CACHE_PRODUCT_TTL_MS ?? 60_000),
  recommendationsTtlMs: Number(process.env.CACHE_RECOMMENDATIONS_TTL_MS ?? 120_000),
  indicatorsTtlMs: Number(process.env.CACHE_INDICATORS_TTL_MS ?? 30_000),
  maxEntries: Number(process.env.CACHE_MAX_ENTRIES ?? 500),
};
