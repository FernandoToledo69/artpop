import { Router } from 'express';
import { prisma } from '../config/database';
import { requestRecommendations } from '../integrations/recommendation.client';
import { RecommendationProduct } from '../recommendation-service/recommendation.types';
import { mapPublicProduct, PublicProductDTO } from '../utils/format.Response';
import { getCachedRecommendations, setCachedRecommendations } from '../cache/catalog.cache';

export const recommendationRoutes = Router();

recommendationRoutes.get('/', async (req, res, next) => {
  try {
    const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
    const cached = getCachedRecommendations<PublicProductDTO[]>(productId);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    const base = productId
      ? await prisma.product.findFirst({
        where: { id: productId, artisan: { is: { status: 'ACTIVE' } } },
        include: { artisan: true },
      })
      : null;
    const products = await prisma.product.findMany({
      where: {
        artisan: { is: { status: 'ACTIVE' } },
        ...(productId ? { id: { not: productId } } : {}),
      },
      include: { artisan: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!base) {
      const fallback = products.slice(0, 8).map(mapPublicProduct);
      setCachedRecommendations(fallback, productId);
      res.setHeader('X-Cache', 'MISS');
      res.json(fallback);
      return;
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
    setCachedRecommendations(recommendedProducts, productId);
    res.setHeader('X-Cache', 'MISS');
    res.json(recommendedProducts);
  } catch (error) {
    next(error);
  }
});