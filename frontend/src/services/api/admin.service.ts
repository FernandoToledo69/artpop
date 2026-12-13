import { Product } from '../../types/produto';
import { readProducts } from './produtos.service';
import { fetchOrders, Order, readAllOrders, updateOrderStatus as updateStoredOrderStatus, updateOrderStatusRemotely } from './pedidos.service';
import { fetchPublicArtisans, readArtisans } from './artesoes.service';
import { demoProducts } from '../../mocks/products';
import { apiFetch, isApiConfigured } from './client';

export interface AdminSnapshot { products: Product[]; orders: Order[]; artisans: ReturnType<typeof readArtisans>; }
export interface SystemMetrics {
  capturedAt: string;
  operatingSystem: {
    platform: string;
    release: string;
    hostname: string;
    uptimeSeconds: number;
  };
  cpu: { usagePercent: number; cores: number };
  memory: { totalBytes: number; usedBytes: number; availableBytes: number; usagePercent: number };
  containerMemory: {
    supported: boolean;
    reason?: string;
    currentBytes: number | null;
    limitBytes: number | null;
    usagePercent: number | null;
    events: { high: number; max: number; oom: number; oomKill: number };
  };
  processMemory: {
    rssBytes: number;
    heapUsedBytes: number;
    heapTotalBytes: number;
    externalBytes: number;
    arrayBuffersBytes: number;
  };
  storage: { path: string; totalBytes: number; usedBytes: number; availableBytes: number; usagePercent: number };
}
export type DependencyStatus = 'healthy' | 'degraded' | 'unhealthy';
export interface MonitoringSnapshot {
  capturedAt: string;
  api: {
    status: 'online';
    overallStatus: DependencyStatus;
    uptimeSeconds: number;
    http: {
      windowSeconds: number;
      totalRequests: number;
      serverErrors: number;
      errorRatePercent: number;
      p95LatencyMs: number | null;
    };
  };
  dependencies: Record<'database' | 'redis' | 'recommendations', {
    status: DependencyStatus;
    latencyMs: number | null;
  }>;
  queues: Array<{
    name: string;
    transport: 'memory' | 'redis';
    enqueued: number;
    processed: number;
    failed: number;
    pending: number;
  }>;
}
export interface PendingArtisan {
  id: string;
  name: string;
  city: string;
  state: string;
  phone: string;
  bio: string;
  avatarImage: string;
  createdAt: string;
  user: { name: string; email: string };
}
export type ArtisanModerationStatus = 'ACTIVE' | 'REJECTED';

export function readAdminSnapshot(): AdminSnapshot {
  return { products: [...demoProducts, ...readProducts().filter((product) => !demoProducts.some((demo) => demo.id === product.id))], orders: readAllOrders(), artisans: readArtisans() };
}

export async function fetchAdminSnapshot(): Promise<AdminSnapshot> {
  if (!isApiConfigured()) return readAdminSnapshot();
  const [products, orders, artisans] = await Promise.all([
    apiFetch<Product[]>('/api/produtos'),
    fetchOrders(),
    fetchPublicArtisans(),
  ]);
  return { products, orders, artisans };
}

export function updateOrderStatus(orderId: string, status: Order['status']): Order[] {
  updateStoredOrderStatus(orderId, status);
  return readAllOrders();
}

export async function saveAdminOrderStatus(orderId: string, status: Order['status']): Promise<Order[]> {
  if (!isApiConfigured()) return updateOrderStatus(orderId, status);
  return updateOrderStatusRemotely(orderId, status);
}

export async function fetchPendingArtisans(): Promise<PendingArtisan[]> {
  if (!isApiConfigured()) throw new Error('Configure NEXT_PUBLIC_API_URL para acessar a fila de curadoria.');
  return apiFetch<PendingArtisan[]>('/api/admin/artesaos/pendentes');
}

export async function fetchSystemMetrics(): Promise<SystemMetrics> {
  if (!isApiConfigured()) throw new Error('Configure NEXT_PUBLIC_API_URL para monitorar os recursos do servidor.');
  return apiFetch<SystemMetrics>('/api/admin/recursos');
}

export async function fetchMonitoringSnapshot(): Promise<MonitoringSnapshot> {
  if (!isApiConfigured()) throw new Error('Configure NEXT_PUBLIC_API_URL para monitorar a disponibilidade e as filas.');
  return apiFetch<MonitoringSnapshot>('/api/admin/monitoramento');
}

export async function moderateArtisan(
  artisanId: string,
  status: ArtisanModerationStatus,
  reason?: string,
): Promise<void> {
  if (!isApiConfigured()) throw new Error('Configure NEXT_PUBLIC_API_URL para moderar cadastros.');
  await apiFetch(`/api/admin/artesaos/${encodeURIComponent(artisanId)}/moderacao`, {
    method: 'PATCH',
    body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
  });
}