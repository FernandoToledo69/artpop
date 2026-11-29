'use client';

import { useEffect, useState } from 'react';
import { fetchCart } from '../../services/api/carrinho.service';
import { getCurrentUser } from '../../services/api/auth.service';

export default function CartLink() {
	const [itemCount, setItemCount] = useState(0);

	useEffect(() => {
		let latestRequest = 0;
		const updateCount = () => {
			const requestId = ++latestRequest;
			if (!getCurrentUser()) {
				setItemCount(0);
				return;
			}
			fetchCart()
				.then((items) => {
					if (requestId === latestRequest) setItemCount(items.reduce((total, item) => total + item.quantity, 0));
				})
				.catch((error: unknown) => {
					console.error('Failed to update cart count:', error);
				});
		};
		updateCount();
		window.addEventListener('cart-updated', updateCount);
		window.addEventListener('auth-updated', updateCount);
		window.addEventListener('storage', updateCount);
		return () => {
			window.removeEventListener('cart-updated', updateCount);
			window.removeEventListener('auth-updated', updateCount);
			window.removeEventListener('storage', updateCount);
		};
	}, []);

	return <a className="cart-link" href="/carrinho" aria-label={`Abrir carrinho${itemCount ? ` com ${itemCount} ${itemCount === 1 ? 'item' : 'itens'}` : ''}`}><span aria-hidden="true">🛒</span><span>Carrinho</span>{itemCount > 0 && <b>{itemCount}</b>}</a>;
}