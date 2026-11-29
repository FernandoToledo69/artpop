import type { AuthUser } from '../../types/auth';
import { Product } from '../../types/produto';
import { isProductOwner, readCatalogProducts } from './produtos.service';
import { getUserScopedStorageKey } from './user-storage';
import { apiFetch, isApiConfigured } from './client';

const CART_STORAGE_KEY = 'origem:cart';
const SHIPPING_SELECTION_KEY = 'origem:shipping-selection';

export interface CartItem {
	id: string;
	title: string;
	artisanName: string;
	artisanId?: string;
	artisanCity: string;
	price: number;
	quantity: number;
	stock: number;
	weightKg: number;
	lengthCm: number;
	widthCm: number;
	heightCm: number;
	category: Product['category'];
	mainImage: string;
}

export function getArtisanName(product: Product): string {
	return product.artisanName ?? `Ateliê ${product.artisanCity}`;
}

export function readCart(): CartItem[] {
	if (typeof window === 'undefined') return [];

	try {
		const savedItems = JSON.parse(localStorage.getItem(getUserScopedStorageKey(CART_STORAGE_KEY)) ?? '[]') as CartItem[];
		const products = readCatalogProducts();
		return savedItems
			.filter((item) => item.quantity > 0)
			.map((item) => {
				const product = products.find((candidate) => candidate.id === item.id);
				return {
					...item,
					weightKg: product?.weightKg ?? item.weightKg ?? 0,
					lengthCm: product?.lengthCm ?? item.lengthCm ?? 0,
					widthCm: product?.widthCm ?? item.widthCm ?? 0,
					heightCm: product?.heightCm ?? item.heightCm ?? 0,
				};
			});
	} catch {
		return [];
	}
}

export async function fetchCart(): Promise<CartItem[]> {
	if (!isApiConfigured()) return readCart();
	return apiFetch<CartItem[]>('/api/carrinho');
}

function notifyCartUpdated(): void {
	if (typeof window !== 'undefined') window.dispatchEvent(new Event('cart-updated'));
}

function saveCart(items: CartItem[]): CartItem[] {
	localStorage.setItem(getUserScopedStorageKey(CART_STORAGE_KEY), JSON.stringify(items));
	notifyCartUpdated();
	return items;
}

export function clearCart(): void {
	localStorage.removeItem(getUserScopedStorageKey(CART_STORAGE_KEY));
	localStorage.removeItem(getUserScopedStorageKey(SHIPPING_SELECTION_KEY));
	window.dispatchEvent(new Event('cart-updated'));
}

export function addToCart(product: Product, currentUser: AuthUser | null, quantityToAdd: number = 1): CartItem[] {
	const items = readCart();
	const currentProduct = readCatalogProducts().find((item) => item.id === product.id);
	if (!currentProduct || isProductOwner(currentProduct, currentUser) || currentProduct.stock <= 0 || quantityToAdd <= 0) return items;
	const existingItem = items.find((item) => item.id === currentProduct.id);

	if (existingItem) {
		existingItem.quantity = Math.min(existingItem.quantity + quantityToAdd, currentProduct.stock);
		return saveCart([...items]);
	}

	return saveCart([...items, {
		id: currentProduct.id,
		title: currentProduct.title,
		artisanName: getArtisanName(currentProduct),
		artisanId: currentProduct.artisanId,
		artisanCity: currentProduct.artisanCity,
		price: currentProduct.price,
		quantity: Math.min(quantityToAdd, currentProduct.stock),
		stock: currentProduct.stock,
		weightKg: currentProduct.weightKg,
		lengthCm: currentProduct.lengthCm,
		widthCm: currentProduct.widthCm,
		heightCm: currentProduct.heightCm,
		category: currentProduct.category,
		mainImage: currentProduct.mainImage,
	}]);
}

export async function addProductToCart(product: Product, currentUser: AuthUser | null, quantityToAdd: number = 1): Promise<CartItem[]> {
	if (!isApiConfigured()) return addToCart(product, currentUser, quantityToAdd);
	if (!currentUser) throw new Error('Entre na sua conta para adicionar uma obra ao carrinho.');
	if (quantityToAdd <= 0) return fetchCart();

	const items = await fetchCart();
	const currentProduct = await apiFetch<Product>(`/api/produtos/${encodeURIComponent(product.id)}`);
	if (isProductOwner(currentProduct, currentUser) || currentProduct.stock <= 0) return items;
	const existingItem = items.find((item) => item.id === currentProduct.id);
	const quantity = Math.min((existingItem?.quantity ?? 0) + quantityToAdd, currentProduct.stock);
	await apiFetch<void>(`/api/carrinho/${encodeURIComponent(currentProduct.id)}`, {
		method: 'PUT',
		body: JSON.stringify({ quantity }),
	});
	notifyCartUpdated();
	return fetchCart();
}

export function updateCartItemQuantity(productId: string, quantity: number): CartItem[] {
	const items = readCart().map((item) => item.id === productId ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock)) } : item);
	return saveCart(items);
}

export async function saveCartItemQuantity(productId: string, quantity: number): Promise<CartItem[]> {
	if (!isApiConfigured()) return updateCartItemQuantity(productId, quantity);
	const items = await fetchCart();
	const item = items.find((cartItem) => cartItem.id === productId);
	if (!item) throw new Error('Esta obra não está mais no carrinho.');
	await apiFetch<void>(`/api/carrinho/${encodeURIComponent(productId)}`, {
		method: 'PUT',
		body: JSON.stringify({ quantity: Math.max(1, Math.min(quantity, item.stock)) }),
	});
	notifyCartUpdated();
	return fetchCart();
}

export function removeFromCart(productId: string): CartItem[] {
	return saveCart(readCart().filter((item) => item.id !== productId));
}

export async function removeCartItem(productId: string): Promise<CartItem[]> {
	if (!isApiConfigured()) return removeFromCart(productId);
	await apiFetch<void>(`/api/carrinho/${encodeURIComponent(productId)}`, { method: 'DELETE' });
	notifyCartUpdated();
	return fetchCart();
}

export type ShippingMethod = 'PAC' | 'SEDEX';

export interface ShippingOption {
	id: ShippingMethod;
	name: string;
	description: string;
	price: number;
	deliveryTime: string;
}

export interface ShippingQuote {
	postalCode: string;
	options: ShippingOption[];
}

export function formatPostalCode(value: string): string {
	const digits = value.replace(/\D/g, '').slice(0, 8);
	return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function saveShippingSelection(option: ShippingOption): void { localStorage.setItem(getUserScopedStorageKey(SHIPPING_SELECTION_KEY), JSON.stringify(option)); }
export function clearShippingSelection(): void { localStorage.removeItem(getUserScopedStorageKey(SHIPPING_SELECTION_KEY)); }
export function readShippingSelection(): ShippingOption | null {
	if (typeof window === 'undefined') return null;
	try { return JSON.parse(localStorage.getItem(getUserScopedStorageKey(SHIPPING_SELECTION_KEY)) ?? 'null') as ShippingOption | null; } catch { return null; }
}

export function calculateShippingTotal(subtotal: number, option: ShippingOption): number {
	return Math.round((subtotal + option.price + Number.EPSILON) * 100) / 100;
}

function getChargeableWeight(items: readonly CartItem[]): number {
	if (items.length === 0) throw new Error('Adicione ao menos uma obra para calcular o frete.');

	let totalWeightKg = 0;
	let totalVolumeCm3 = 0;
	for (const item of items) {
		const measurements = [item.weightKg, item.lengthCm, item.widthCm, item.heightCm];
		if (!measurements.every((value) => Number.isFinite(value) && value > 0)) {
			throw new Error(`A obra "${item.title}" precisa ter peso e dimensões válidos para calcular o frete.`);
		}
		if (!Number.isFinite(item.quantity) || item.quantity < 1) {
			throw new Error(`A quantidade da obra "${item.title}" não é válida para calcular o frete.`);
		}
		totalWeightKg += item.weightKg * item.quantity;
		totalVolumeCm3 += item.lengthCm * item.widthCm * item.heightCm * item.quantity;
	}

	return Math.max(totalWeightKg, totalVolumeCm3 / 5000);
}

export async function calculateShipping(postalCode: string, items?: readonly CartItem[]): Promise<ShippingQuote> {
	const normalizedPostalCode = postalCode.replace(/\D/g, '');

	if (normalizedPostalCode.length !== 8 || /^(\d)\1{7}$/.test(normalizedPostalCode)) {
		throw new Error('Informe um CEP válido com 8 números.');
	}

	const chargeableWeightKg = items ? getChargeableWeight(items) : 1;
	await new Promise((resolve) => setTimeout(resolve, 350));

	const regionalFactor = Number(normalizedPostalCode.slice(0, 2)) % 5;
	const pacPrice = Math.round((18.9 + regionalFactor * 2.45 + Math.max(0, chargeableWeightKg - 1) * 2.5 + Number.EPSILON) * 100) / 100;
	const sedexPrice = Math.round((pacPrice + 14.5 + Number.EPSILON) * 100) / 100;

	return {
		postalCode: normalizedPostalCode,
		options: [
			{ id: 'PAC', name: 'PAC', description: 'Entrega econômica', price: pacPrice, deliveryTime: '8 a 12 dias úteis' },
			{ id: 'SEDEX', name: 'Sedex', description: 'Entrega expressa', price: sedexPrice, deliveryTime: '3 a 5 dias úteis' },
		],
	};
}
