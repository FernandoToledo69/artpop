import { getCachedRecommendations, setCachedRecommendations } from '../cache/catalog.cache';
import { requestRecommendations } from '../integrations/recommendation.client';
import { RecommendationProduct } from '../recommendation-service/recommendation.types';
import { produtosRepository } from '../repositories/produtos.repository';
import { mapPublicProduct, PublicProductDTO } from '../utils/format.Response';

export const recomendacoesService = {
  async list(productId?: string): Promise<{ items: PublicProductDTO[]; cacheHit: boolean }> {
    const cached = await getCachedRecommendations<PublicProductDTO[]>(productId);
    if (cached) return { items: cached, cacheHit: true };

    const base = productId ? await produtosRepository.findActiveById(productId) : null;
    const products = await produtosRepository.findCandidatesExcluding(productId);

    if (!base) {
      const fallback = products.slice(0, 8).map(mapPublicProduct);
      await setCachedRecommendations(fallback, productId);
      return { items: fallback, cacheHit: false };
    }

    const toRecommendationProduct = (product: typeof products[number]): RecommendationProduct => ({
      id: product.id,
      title: product.title,
      category: product.category,
      technique: product.technique,
      description: product.description,
      price: Number(product.price),
      artisanId: product.artisanId,
    });

    const result = await requestRecommendations(
      toRecommendationProduct(base),
      products.map(toRecommendationProduct),
    );
    const productsById = new Map(products.map((product) => [product.id, product]));
    const recommendedProducts = result.recommendations.flatMap(({ id }) => {
      const product = productsById.get(id);
      return product ? [mapPublicProduct(product)] : [];
    });

    await setCachedRecommendations(recommendedProducts, productId);
    return { items: recommendedProducts, cacheHit: false };
  },
};
