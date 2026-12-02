import { cacheConfig } from '../config/cache';
import { cacheClient } from './redis.client';

const PREFIX = {
  catalog: 'catalog:list:',
  product: 'catalog:product:',
  recommendations: 'catalog:reco:',
  indicators: 'admin:indicators',
} as const;

export function buildCatalogCacheKey(category?: string, search?: string): string {
  return `${PREFIX.catalog}${category ?? 'all'}:${(search ?? '').toLowerCase()}`;
}

export function getCachedCatalog<T>(category?: string, search?: string): T | null {
  return cacheClient.get<T>(buildCatalogCacheKey(category, search));
}

export function setCachedCatalog<T>(value: T, category?: string, search?: string): void {
  cacheClient.set(buildCatalogCacheKey(category, search), value, cacheConfig.catalogTtlMs);
}

export function getCachedProduct<T>(productId: string): T | null {
  return cacheClient.get<T>(`${PREFIX.product}${productId}`);
}

export function setCachedProduct<T>(productId: string, value: T): void {
  cacheClient.set(`${PREFIX.product}${productId}`, value, cacheConfig.productTtlMs);
}

export function getCachedRecommendations<T>(productId?: string): T | null {
  return cacheClient.get<T>(`${PREFIX.recommendations}${productId ?? 'default'}`);
}

export function setCachedRecommendations<T>(value: T, productId?: string): void {
  cacheClient.set(`${PREFIX.recommendations}${productId ?? 'default'}`, value, cacheConfig.recommendationsTtlMs);
}

export function getCachedIndicators<T>(): T | null {
  return cacheClient.get<T>(PREFIX.indicators);
}

export function setCachedIndicators<T>(value: T): void {
  cacheClient.set(PREFIX.indicators, value, cacheConfig.indicatorsTtlMs);
}

export function invalidateCatalogCache(productId?: string): void {
  cacheClient.delByPrefix(PREFIX.catalog);
  cacheClient.delByPrefix(PREFIX.recommendations);
  if (productId) {
    cacheClient.del(`${PREFIX.product}${productId}`);
  } else {
    cacheClient.delByPrefix(PREFIX.product);
  }
}

export function invalidateIndicatorsCache(): void {
  cacheClient.del(PREFIX.indicators);
}

export function getCacheStats() {
  return cacheClient.getStats();
}
