'use client';

import type { MouseEvent } from 'react';
import { useEffect, useState } from 'react';
import { fetchCatalogProducts } from '../../services/api/produtos.service';
import { fetchFavoriteIds, toggleFavoriteOnServer } from '../../services/api/favoritos.service';
import { Product } from '../../types/produto';
import SiteHeader from '../../components/layout/SiteHeader';
import LoadingState from '../../components/feedback/LoadingState';
import ErrorState from '../../components/feedback/ErrorState';
import ProductCard from '../../components/produto/ProductCard';

export default function ApplausePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    Promise.all([fetchCatalogProducts(), fetchFavoriteIds()])
      .then(([catalog, ids]) => {
        setProducts(catalog);
        setFavoriteIds(ids);
      })
      .catch((error: unknown) =>
        setLoadError(error instanceof Error ? error.message : 'Não foi possível carregar seus aplausos.'),
      )
      .finally(() => setIsLoading(false));
  }, []);

  function handleToggleFavorite(event: MouseEvent<HTMLButtonElement>, productId: string) {
    event.preventDefault();
    event.stopPropagation();
    void toggleFavoriteOnServer(productId).then(setFavoriteIds);
  }

  const favorites = products.filter((product) => favoriteIds.includes(product.id));

  return (
    <main className="page-shell favorites-page">
      <SiteHeader />
      <div className="breadcrumb">
        <a href="/">Início</a>
        <span>/</span>
        <strong>Aplausos</strong>
      </div>
      <section className="applause-hero">
        <div>
          <p className="eyebrow">
            ARTPOP <span>/</span> MINHA LISTA
          </p>
          <h1>
            Obras que
            <br />
            <em className="applause-highlight">inspiram você</em>
          </h1>
          <p className="intro-copy">Guarde suas criações preferidas para reencontrá-las quando quiser.</p>
        </div>
      </section>
      <p className="applause-result-count">
        {favorites.length} {favorites.length === 1 ? 'obra aplaudida' : 'obras aplaudidas'}
      </p>
      {isLoading ? (
        <LoadingState message="Carregando seus aplausos..." />
      ) : loadError ? (
        <ErrorState message={loadError} />
      ) : favorites.length === 0 ? (
        <section className="cart-empty">
          <h2>Nenhuma obra aplaudida ainda.</h2>
          <p>Explore a vitrine e toque nas palmas para criar sua lista.</p>
          <a className="catalog-action" href="/">
            Explorar obras
          </a>
        </section>
      ) : (
        <div className="marketplace-grid favorites-grid">
          {favorites.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite
              onToggleFavorite={handleToggleFavorite}
              showStockInfo={false}
            />
          ))}
        </div>
      )}
    </main>
  );
}
