'use client';

import type { MouseEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { fetchCatalogProducts } from '../../services/api/produtos.service';
import { Product } from '../../types/produto';
import { demoProducts } from '../../mocks/products';
import { fetchFavoriteIds, toggleFavoriteOnServer } from '../../services/api/favoritos.service';
import LoadingState from '../feedback/LoadingState';
import ErrorState from '../feedback/ErrorState';
import { filterProductsByMunicipality, municipalities, sortProductsByOrder } from './marketplace-filters';

export { demoProducts } from '../../mocks/products';

const categories = { all: 'Todas as categorias', ceramica: 'Cerâmica', madeira: 'Madeira', textil: 'Têxtil', joalheria: 'Joalheria', outros: 'Outros' };
const categoryLabels: Record<Product['category'], string> = { ceramica: 'Cerâmica', madeira: 'Madeira', textil: 'Têxtil', joalheria: 'Joalheria', outros: 'Outros', '': 'Outros' };

export default function MarketplaceProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [municipality, setMunicipality] = useState('Todos os municípios');
  const [category, setCategory] = useState('all');
  const [technique, setTechnique] = useState('Todas as técnicas');
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('relevance');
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

  const techniques = useMemo(() => ['Todas as técnicas', ...Array.from(new Set(products.map((product) => product.technique))).sort()], [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');
    const municipalityProducts = filterProductsByMunicipality(products, municipality);
    const matchingProducts = municipalityProducts.filter((product) => {
      const matchesCategory = category === 'all' || product.category === category;
      const matchesTechnique = technique === 'Todas as técnicas' || product.technique === technique;
      const matchesQuery = !normalizedQuery || [product.title, product.technique, product.artisanCity].join(' ').toLocaleLowerCase('pt-BR').includes(normalizedQuery);
      return matchesCategory && matchesTechnique && matchesQuery;
    });
    return sortProductsByOrder(matchingProducts, sortOrder);
  }, [category, municipality, products, query, sortOrder, technique]);

  const isFiltering = query.trim() !== '' || municipality !== 'Todos os municípios' || category !== 'all' || technique !== 'Todas as técnicas';

  return (
    <>
      {!isFiltering && (
        <section className="home-hero"><div><p className="eyebrow">ARTPOP <span>/</span> FEITO À MÃO</p><h1>Encontre uma peça<br /><span className="title-highlight">com alma</span></h1><p>Obras autorais, técnicas ancestrais e novos fazeres reunidos em um só lugar.</p></div><div className="home-hero-stamp"><strong>feito</strong><span>por muitas mãos</span></div></section>
      )}
      <section className="marketplace-section" aria-labelledby="marketplace-title">
        <div className="marketplace-heading"><div><p className="eyebrow">VITRINE DE OBRAS</p><h2 id="marketplace-title">Encontre arte perto de você</h2><p>Explore criações autorais e encontre uma peça com a sua história.</p></div><a className="catalog-action" href="/painel-artesao/anunciar">Anunciar obra</a></div>
        <div className="marketplace-filters"><label>Município<select value={municipality} onChange={(event) => setMunicipality(event.target.value)}>{municipalities.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label>Categoria<select value={category} onChange={(event) => setCategory(event.target.value)}>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Técnica<select value={technique} onChange={(event) => setTechnique(event.target.value)}>{techniques.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label>Ordenar resultados<select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} aria-label="Ordenar resultados"><option value="relevance">Mais recentes</option><option value="oldest">Mais antigas</option><option value="price-asc">Menor valor para o maior</option><option value="price-desc">Maior preço</option><option value="title-asc">Ordem alfabética</option></select></label></div>
        {isLoading ? <LoadingState message="Carregando obras..." /> : loadError ? <ErrorState message={loadError} /> : <><p className="marketplace-result" aria-live="polite"><strong>{filteredProducts.length}</strong> {filteredProducts.length === 1 ? 'obra encontrada' : 'obras encontradas'}{municipality !== 'Todos os municípios' && <> em <strong>{municipality}</strong></>}</p>
        {filteredProducts.length === 0 ? <div className="catalog-empty"><h3>Nenhuma obra encontrada</h3><p>Ajuste os filtros para descobrir outras criações.</p></div> : <div className="marketplace-grid">{filteredProducts.map((product) => <a className="marketplace-card" href={`/produtos/${product.id}`} key={product.id}><button className={`favorite-button${favoriteIds.includes(product.id) ? ' is-favorite' : ''}`} type="button" onClick={(event) => handleFavorite(event, product.id)} aria-label={favoriteIds.includes(product.id) ? `Remover aplauso de ${product.title}` : `Aplaudir ${product.title}`} aria-pressed={favoriteIds.includes(product.id)}>{favoriteIds.includes(product.id) ? '👏' : '👏'}</button><div className={`marketplace-image marketplace-image-${product.category}`}><span aria-hidden="true">{product.mainImage ? <img src={product.mainImage} alt={`Imagem da obra ${product.title}`} /> : product.category === 'ceramica' ? 'FORMA' : product.category === 'madeira' ? 'RAIZ' : product.category === 'textil' ? 'FIO' : product.category === 'joalheria' ? 'LUZ' : 'TRAÇO'}</span></div><div className="marketplace-card-body"><p className="marketplace-category">{categoryLabels[product.category]} · {product.technique}</p><h3>{product.title}</h3><p className={`marketplace-city${product.stock === 0 ? ' marketplace-stock-unavailable' : ''}`}>{product.stock === 0 ? 'Esgotada' : `${product.artisanCity || 'Município não informado'} · ${product.stock} disponíveis`}</p><strong>R$ {product.price.toFixed(2).replace('.', ',')}</strong></div></a>)}</div>}
        </>}
      </section>
    </>
  );
}