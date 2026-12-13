import { Product } from '../../types/produto';
import {
  binarySearch,
  mergeSort,
  SearchAlgorithm,
  SortAlgorithm,
  sequentialFilter,
  sortWithAlgorithm,
} from '../../lib/aed/algorithms';

export const municipalities = ['Todos os municípios', 'Recife', 'Olinda', 'Jaboatão dos Guararapes', 'Caruaru'];
export const sortingAlgorithms: Array<{ value: SortAlgorithm; label: string }> = [
  { value: 'insertion', label: 'Insertion sort' },
  { value: 'selection', label: 'Selection sort' },
  { value: 'merge', label: 'Merge sort' },
  { value: 'quick', label: 'Quick sort' },
];
export const searchAlgorithms: Array<{ value: SearchAlgorithm; label: string }> = [
  { value: 'sequential', label: 'Trecho (sequencial)' },
  { value: 'binary', label: 'Título exato (binária)' },
];

function normalizeMunicipality(municipality: string): string {
  return municipality
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function filterProductsByMunicipality(products: Product[], municipality: string): Product[] {
  if (normalizeMunicipality(municipality) === normalizeMunicipality('Todos os municípios')) return products;

  const selectedMunicipality = normalizeMunicipality(municipality);
  return products.filter((product) => normalizeMunicipality(product.artisanCity) === selectedMunicipality);
}

function normalizeTitle(title: string): string {
  return title.trim().toLocaleLowerCase('pt-BR');
}

export function searchProductsByQuery(
  products: Product[],
  query: string,
  algorithm: SearchAlgorithm = 'sequential',
): Product[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');
  if (!normalizedQuery) return products;

  if (algorithm === 'binary') {
    const sorted = mergeSort(products, (first, second) =>
      normalizeTitle(first.title).localeCompare(normalizeTitle(second.title), 'pt-BR'),
    );
    const compareTitle = (product: Product, title: string) =>
      normalizeTitle(product.title).localeCompare(title, 'pt-BR');
    const firstMatch = binarySearch(sorted, normalizedQuery, compareTitle);
    if (firstMatch < 0) return [];

    let end = firstMatch + 1;
    while (end < sorted.length && compareTitle(sorted[end], normalizedQuery) === 0) end += 1;
    return sorted.slice(firstMatch, end);
  }

  return sequentialFilter(products, (product) =>
    [product.title, product.technique, product.artisanCity]
      .join(' ')
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedQuery),
  );
}

export function sortProductsByOrder(
  products: Product[],
  sortOrder: string,
  algorithm: SortAlgorithm = 'merge',
): Product[] {
  const compareProducts = (firstProduct: Product, secondProduct: Product): number => {
    if (sortOrder === 'price-asc') return firstProduct.price - secondProduct.price;
    if (sortOrder === 'price-desc') return secondProduct.price - firstProduct.price;
    if (sortOrder === 'oldest') return new Date(firstProduct.createdAt).getTime() - new Date(secondProduct.createdAt).getTime();
    if (sortOrder === 'title-asc') return firstProduct.title.localeCompare(secondProduct.title, 'pt-BR');
    return new Date(secondProduct.createdAt).getTime() - new Date(firstProduct.createdAt).getTime();
  };
  return sortWithAlgorithm(
    products.map((product, index) => ({ product, index })),
    (first, second) => compareProducts(first.product, second.product) || first.index - second.index,
    algorithm,
  ).map(({ product }) => product);
}
