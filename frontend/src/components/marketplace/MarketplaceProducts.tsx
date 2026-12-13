'use client';

import type { MouseEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { fetchCatalogProducts } from '../../services/api/produtos.service';
import { Product } from '../../types/produto';
import { demoProducts } from '../../mocks/products';
import { HashTable } from '../../lib/aed/data-structures';
import { mergeSort, SearchAlgorithm, SortAlgorithm } from '../../lib/aed/algorithms';
import { fetchFavoriteIds, toggleFavoriteOnServer } from '../../services/api/favoritos.service';
import LoadingState from '../feedback/LoadingState';
import ErrorState from '../feedback/ErrorState';
import ProductCard from '../produto/ProductCard';
import {
  filterProductsByMunicipality,
  municipalities,
  searchAlgorithms,
  searchProductsByQuery,
  sortProductsByOrder,
  sortingAlgorithms,
} from './marketplace-filters';

export { demoProducts } from '../../mocks/products';

const categories = { all: 'Todas as categorias', ceramica: 'Cerâmica', madeira: 'Madeira', textil: 'Têxtil', joalheria: 'Joalheria', outros: 'Outros' };

export default function MarketplaceProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [municipality, setMunicipality] = useState('Todos os municípios');
  const [category, setCategory] = useState('all');
  const [technique, setTechnique] = useState('Todas as técnicas');
  const [query, setQuery] = useState('');
  const [searchAlgorithm, setSearchAlgorithm] = useState<SearchAlgorithm>('sequential');
  const [sortOrder, setSortOrder] = useState('relevance');
  const [sortAlgorithm, setSortAlgorithm] = useState<SortAlgorithm>('merge');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    fetchCatalogProducts()
      .then(setProducts)
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Não foi possível carregar a vitrine.'))
      .finally(() => setIsLoading(false));
    fetchFavoriteIds().then(setFavoriteIds).catch(() => setFavoriteIds([]));
    setQuery(new URLSearchParams(window.location.search).get('q') ?? '');
  }, []);

  function handleFavorite(event: MouseEvent<HTMLButtonElement>, productId: string) {
    event.preventDefault();
    event.stopPropagation();
    void toggleFavoriteOnServer(productId).then(setFavoriteIds);
  }

  const techniques = useMemo(() => {
    const uniqueTechniques = new HashTable<true>();
    for (const product of products) uniqueTechniques.set(product.technique, true);
    return ['Todas as técnicas', ...mergeSort(uniqueTechniques.keys(), (first, second) => first.localeCompare(second, 'pt-BR'))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const municipalityProducts = filterProductsByMunicipality(products, municipality);
    const matchingProducts = municipalityProducts.filter((product) => {
      const matchesCategory = category === 'all' || product.category === category;
      const matchesTechnique = technique === 'Todas as técnicas' || product.technique === technique;
      return matchesCategory && matchesTechnique;
    });
    const searchedProducts = searchProductsByQuery(matchingProducts, query, searchAlgorithm);
    return sortProductsByOrder(searchedProducts, sortOrder, sortAlgorithm);
  }, [category, municipality, products, query, searchAlgorithm, sortAlgorithm, sortOrder, technique]);

  const isFiltering = query.trim() !== '' || municipality !== 'Todos os municípios' || category !== 'all' || technique !== 'Todas as técnicas';

  return (
    <>
      {!isFiltering && (
        <section className="home-hero"><div><p className="eyebrow">ARTPOP <span>/</span> FEITO À MÃO</p><h1>Encontre uma peça<br /><span className="title-highlight">com alma</span></h1><p>Obras autorais, técnicas ancestrais e novos fazeres reunidos em um só lugar.</p></div><div className="home-hero-stamp"><strong>feito</strong><span>por muitas mãos</span></div></section>
      )}
      <section className="marketplace-section" aria-labelledby="marketplace-title">
        <div className="marketplace-heading"><div><p className="eyebrow">VITRINE DE OBRAS</p><h2 id="marketplace-title">Encontre arte perto de você</h2><p>Explore criações autorais e encontre uma peça com a sua história.</p></div><a className="catalog-action" href="/painel-artesao/anunciar">Anunciar obra</a></div>
        <div className="marketplace-filters">
          <label>Município
            <select value={municipality} onChange={(event) => setMunicipality(event.target.value)}>
              {municipalities.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>Categoria
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Técnica
            <select value={technique} onChange={(event) => setTechnique(event.target.value)}>
              {techniques.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>Busca
            <select
              value={searchAlgorithm}
              onChange={(event) => {
                const selectedAlgorithm = searchAlgorithms.find((algorithm) => algorithm.value === event.target.value);
                if (selectedAlgorithm) setSearchAlgorithm(selectedAlgorithm.value);
              }}
              aria-label="Algoritmo de busca"
            >
              {searchAlgorithms.map((algorithm) => <option key={algorithm.value} value={algorithm.value}>{algorithm.label}</option>)}
            </select>
          </label>
          <label>Ordenar resultados
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} aria-label="Ordenar resultados">
              <option value="relevance">Mais recentes</option>
              <option value="oldest">Mais antigas</option>
              <option value="price-asc">Menor valor para o maior</option>
              <option value="price-desc">Maior preço</option>
              <option value="title-asc">Ordem alfabética</option>
            </select>
          </label>
          <label>Algoritmo AED
            <select
              value={sortAlgorithm}
              onChange={(event) => {
                const selectedAlgorithm = sortingAlgorithms.find((algorithm) => algorithm.value === event.target.value);
                if (selectedAlgorithm) setSortAlgorithm(selectedAlgorithm.value);
              }}
              aria-label="Algoritmo de ordenação da vitrine"
            >
              {sortingAlgorithms.map((algorithm) => <option key={algorithm.value} value={algorithm.value}>{algorithm.label}</option>)}
            </select>
          </label>
        </div>
        {isLoading ? <LoadingState message="Carregando obras..." /> : loadError ? <ErrorState message={loadError} /> : <><p className="marketplace-result" aria-live="polite"><strong>{filteredProducts.length}</strong> {filteredProducts.length === 1 ? 'obra encontrada' : 'obras encontradas'}{municipality !== 'Todos os municípios' && <> em <strong>{municipality}</strong></>}</p>
        {filteredProducts.length === 0 ? (
          <div className="catalog-empty">
            <h3>Nenhuma obra encontrada</h3>
            <p>Ajuste os filtros para descobrir outras criações.</p>
          </div>
        ) : (
          <div className="marketplace-grid">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favoriteIds.includes(product.id)}
                onToggleFavorite={handleFavorite}
              />
            ))}
          </div>
        )}
        </>}
      </section>
    </>
  );
}