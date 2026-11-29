'use client';

import { useEffect, useState } from 'react';
import SiteHeader from '../layout/SiteHeader';
import { fetchArtisanOrders, Order, OrderStatus, updateArtisanOrderStatusRemotely } from '../../services/api/pedidos.service';
import { getCurrentUser } from '../../services/api/auth.service';
import LoadingState from '../feedback/LoadingState';
import ErrorState from '../feedback/ErrorState';

export default function ArtisanOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const artisanId = getCurrentUser()?.artisanId;
  useEffect(() => {
    if (!artisanId) {
      setOrders([]);
      setIsLoading(false);
      return;
    }
    let active = true;
    fetchArtisanOrders(artisanId)
      .then((items) => { if (active) setOrders(items); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Não foi possível carregar as vendas.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [artisanId]);
  async function update(orderId: string, status: OrderStatus) {
    if (!artisanId) return;
    setError('');
    try {
      setOrders(await updateArtisanOrderStatusRemotely(orderId, status, artisanId));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Não foi possível atualizar o pedido.');
    }
  }
  return <main className="page-shell"><SiteHeader /><section className="page-intro"><div className="intro-copy-block"><p className="eyebrow">VENDAS</p><h1>Pedidos<br /><span className="title-highlight">recebidos</span></h1><p className="intro-copy">Acompanhe e atualize o status das compras das suas obras.</p></div></section><section className="catalog-section">{error && <ErrorState message={error} />}{isLoading ? <LoadingState message="Carregando vendas..." /> : orders.length === 0 ? <div className="catalog-empty"><h2>Nenhuma venda ainda</h2><p>Os pedidos das suas obras aparecerão aqui.</p></div> : orders.map((order) => <article className="product-row" key={order.id}><div className="product-info"><p className="eyebrow">{order.id}</p><h3>{order.items.map((item) => item.title).join(', ')}</h3><p>R$ {order.total.toFixed(2).replace('.', ',')} · {order.status}</p></div><select value={order.status} onChange={(event) => void update(order.id, event.target.value as OrderStatus)}><option>Pendente</option><option>Enviado</option><option>Concluído</option><option>Cancelado</option></select></article>)}</section></main>;
}