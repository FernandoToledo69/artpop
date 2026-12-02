'use client';

import type { MouseEvent } from 'react';
import { Product } from '../../types/produto';

const categoryLabels: Record<Product['category'], string> = {
  ceramica: 'Cerâmica',
  madeira: 'Madeira',
  textil: 'Têxtil',
  joalheria: 'Joalheria',
  outros: 'Outros',
  '': 'Outros',
};

const categoryFallbackLabels: Record<Product['category'], string> = {
  ceramica: 'FORMA',
  madeira: 'RAIZ',
  textil: 'FIO',
  joalheria: 'LUZ',
  outros: 'TRAÇO',
  '': 'FORMA',
};

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  onToggleFavorite: (event: MouseEvent<HTMLButtonElement>, productId: string) => void;
  showStockInfo?: boolean;
}

export default function ProductCard({
  product,
  isFavorite,
  onToggleFavorite,
  showStockInfo = true,
}: ProductCardProps) {
  const categoryLabel = categoryLabels[product.category];
  const fallbackStamp = categoryFallbackLabels[product.category];

  return (
    <a className="marketplace-card" href={`/produtos/${product.id}`}>
      <button
        className={`favorite-button${isFavorite ? ' is-favorite' : ''}`}
        type="button"
        onClick={(event) => onToggleFavorite(event, product.id)}
        aria-label={isFavorite ? `Remover aplauso de ${product.title}` : `Aplaudir ${product.title}`}
        aria-pressed={isFavorite}
      >
        👏
      </button>
      <div className={`marketplace-image marketplace-image-${product.category}`}>
        {product.mainImage ? (
          <img src={product.mainImage} alt={`Imagem da obra ${product.title}`} />
        ) : (
          <span aria-hidden="true">{fallbackStamp}</span>
        )}
      </div>
      <div className="marketplace-card-body">
        <p className="marketplace-category">
          {showStockInfo ? `${categoryLabel} · ${product.technique}` : `${product.technique} · ${product.artisanCity}`}
        </p>
        <h3>{product.title}</h3>
        {showStockInfo && (
          <p className={`marketplace-city${product.stock === 0 ? ' marketplace-stock-unavailable' : ''}`}>
            {product.stock === 0
              ? 'Esgotada'
              : `${product.artisanCity || 'Município não informado'} · ${product.stock} disponíveis`}
          </p>
        )}
        <strong>R$ {product.price.toFixed(2).replace('.', ',')}</strong>
      </div>
    </a>
  );
}
