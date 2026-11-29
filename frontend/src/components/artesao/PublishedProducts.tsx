'use client';

import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { fetchArtisanProducts, removeProduct, saveProductStock } from '../../services/api/produtos.service';
import { Product } from '../../types/produto';
import { getCurrentUser } from '../../services/api/auth.service';
import LoadingState from '../feedback/LoadingState';
import ErrorState from '../feedback/ErrorState';

const categoryLabels: Record<Product['category'], string> = {
  ceramica: 'Cerâmica', madeira: 'Madeira', textil: 'Têxtil', joalheria: 'Joalheria', outros: 'Outros', '': 'Sem categoria',
};

export default function PublishedProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [savedProductId, setSavedProductId] = useState('');
  const [productPendingDeletion, setProductPendingDeletion] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const artisanId = getCurrentUser()?.artisanId;
    if (!artisanId) {
      setProducts([]);
      setIsLoading(false);
      return;
    }
    let active = true;
    fetchArtisanProducts(artisanId)
      .then((items) => { if (active) setProducts(items); })
      .catch((error: unknown) => {
        if (active) setActionError(error instanceof Error ? error.message : 'Não foi possível carregar seus produtos.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');
    if (!normalizedQuery) return products;
    return products.filter((product) => [product.title, product.category, product.technique].join(' ').toLocaleLowerCase('pt-BR').includes(normalizedQuery));
  }, [products, query]);

  function handleStockChange(productId: string, event: ChangeEvent<HTMLInputElement>) {
    const stock = Math.max(0, Number(event.target.value) || 0);
    setProducts((currentProducts) => currentProducts.map((product) => product.id === productId ? { ...product, stock } : product));
    setSavedProductId('');
  }

  async function saveStock(product: Product) {
    setActionError('');
    try {
      const updatedProduct = await saveProductStock(product.id, product.stock, product);
      if (!updatedProduct) throw new Error('Não foi possível atualizar o estoque.');
      setProducts((currentProducts) => currentProducts.map((item) => item.id === product.id ? updatedProduct : item));
      setSavedProductId(product.id);
      window.setTimeout(() => setSavedProductId(''), 2200);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível atualizar o estoque.');
    }
  }

  async function confirmProductDeletion() {
    if (!productPendingDeletion) return;
    setActionError('');
    try {
      await removeProduct(productPendingDeletion.id);
      setProducts((currentProducts) => currentProducts.filter((product) => product.id !== productPendingDeletion.id));
      setSavedProductId('');
      setProductPendingDeletion(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível excluir o anúncio.');
    }
  }

  return (
    <section className="catalog-section" aria-labelledby="catalog-title">
      <div className="catalog-heading">
        <div><p className="eyebrow">MEUS PRODUTOS</p><h2 id="catalog-title">Minhas obras publicadas</h2><p>Consulte suas obras e mantenha a quantidade em estoque sempre atualizada.</p></div>
        <a className="catalog-action" href="/painel-artesao/anunciar">+ Anunciar obra</a>
      </div>
      <label className="catalog-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome, categoria ou técnica" aria-label="Buscar obras publicadas" /></label>
      <div className="catalog-summary" aria-live="polite"><strong>{filteredProducts.length}</strong> {filteredProducts.length === 1 ? 'obra encontrada' : 'obras encontradas'}</div>
      {actionError && <ErrorState message={actionError} />}
      {isLoading ? <LoadingState message="Carregando seus produtos..." /> : products.length === 0 ? (
        <div className="catalog-empty"><h3>Seu catálogo ainda está vazio</h3><p>Publique sua primeira obra para acompanhar a disponibilidade por aqui.</p><a className="catalog-action" href="/painel-artesao/anunciar">Publicar primeira obra</a></div>
      ) : filteredProducts.length === 0 ? (
        <div className="catalog-empty"><h3>Nenhuma obra encontrada</h3><p>Tente buscar por outro nome, categoria ou técnica.</p></div>
      ) : (
        <div className="product-list">{filteredProducts.map((product) => (
          <article className="product-row" key={product.id}>
            <div className="product-image">{product.mainImage ? <img src={product.mainImage} alt="" /> : <span aria-hidden="true">artpop</span>}</div>
            <div className="product-info"><h3>{product.title}</h3><p>{categoryLabels[product.category]} · {product.technique}</p><strong>R$ {product.price.toFixed(2).replace('.', ',')}</strong></div>
            <div className="stock-control"><label htmlFor={`stock-${product.id}`}>Estoque disponível</label><div className="stock-input"><input id={`stock-${product.id}`} type="number" min="0" step="1" value={product.stock} onChange={(event) => handleStockChange(product.id, event)} /><span>un.</span></div><button type="button" onClick={() => saveStock(product)}>Confirmar estoque</button><div className="product-row-actions"><a className="edit-product-link" href={`/painel-artesao/editar/${product.id}`}>Editar</a><a className="edit-product-link" href={`/produtos/${product.id}`}>Ver anúncio</a><button className="delete-product-link" type="button" onClick={() => setProductPendingDeletion(product)}>Excluir anúncio</button></div>{savedProductId === product.id && <small role="status">Estoque atualizado</small>}</div>
          </article>
        ))}</div>
      )}
      {productPendingDeletion && <div className="announcement-success-backdrop" role="presentation"><section className="announcement-success-modal product-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="product-delete-title" aria-describedby="product-delete-description"><h2 id="product-delete-title">Confirmar exclusão</h2><p id="product-delete-description">Deseja mesmo excluir o anúncio dessa obra?</p><div className="product-delete-actions"><button type="button" onClick={confirmProductDeletion}>Sim</button><button className="product-delete-cancel" type="button" onClick={() => setProductPendingDeletion(null)}>Não</button></div></section></div>}
    </section>
  );
}