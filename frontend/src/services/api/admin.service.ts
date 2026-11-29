import { Product } from '../../types/produto';
import { readProducts } from './produtos.service';
import { fetchOrders, Order, readAllOrders, updateOrderStatus as updateStoredOrderStatus, updateOrderStatusRemotely } from './pedidos.service';
import { fetchPublicArtisans, readArtisans } from './artesoes.service';
import { demoProducts } from '../../mocks/products';
import { apiFetch, isApiConfigured } from './client';

export interface AdminSnapshot { products: Product[]; orders: Order[]; artisans: ReturnType<typeof readArtisans>; }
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