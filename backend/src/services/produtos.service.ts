import { ProductCategory } from '@prisma/client';
import {
  getCachedCatalog,
  getCachedProduct,
  invalidateCatalogCache,
  setCachedCatalog,
  setCachedProduct,
} from '../cache/catalog.cache';
import { enqueueProductImageProcessing } from '../jobs/processImages.job';
import { artesoesRepository } from '../repositories/artesoes.repository';
import { produtosRepository } from '../repositories/produtos.repository';
import { AppError } from '../utils/AppError';
import { mapPublicProduct, PublicProductDTO } from '../utils/format.Response';

const categoryMap: Record<string, ProductCategory> = {
  ceramica: 'CERAMICA',
  madeira: 'MADEIRA',
  textil: 'TEXTIL',
  joalheria: 'JOALHERIA',
  outros: 'OUTROS',
};

export const produtosService = {
  async list(rawCategory?: string, search = ''): Promise<{ items: PublicProductDTO[]; cacheHit: boolean }> {
    const cached = await getCachedCatalog<PublicProductDTO[]>(rawCategory, search);
    if (cached) return { items: cached, cacheHit: true };

    const category = rawCategory ? categoryMap[rawCategory] : undefined;
    const products = await produtosRepository.findActiveCatalog(category, search);
    const items = products.map(mapPublicProduct);
    await setCachedCatalog(items, rawCategory, search);
    return { items, cacheHit: false };
  },

  async getById(productId: string): Promise<{ item: PublicProductDTO; cacheHit: boolean }> {
    const cached = await getCachedProduct<PublicProductDTO>(productId);
    if (cached) return { item: cached, cacheHit: true };

    const product = await produtosRepository.findActiveById(productId);
    if (!product) throw new AppError(404, 'Produto não encontrado.');
    const item = mapPublicProduct(product);
    await setCachedProduct(productId, item);
    return { item, cacheHit: false };
  },

  async create(userId: string, data: {
    title: string;
    category: string;
    technique: string;
    description: string;
    price: number;
    stock: number;
    weightKg: number;
    lengthCm: number;
    widthCm: number;
    heightCm: number;
    mainImage: string;
    additionalImages: string[];
    shippingEstimated?: boolean;
  }) {
    const artisan = await artesoesRepository.findByUserId(userId);
    if (!artisan) throw new AppError(404, 'Perfil de artesão não encontrado.');

    const product = await produtosRepository.create({
      ...data,
      category: categoryMap[data.category],
      artisanId: artisan.id,
    });
    await invalidateCatalogCache();
    enqueueProductImageProcessing({
      productId: product.id,
      mainImage: product.mainImage,
      additionalImages: product.additionalImages,
    });
    return mapPublicProduct(product);
  },

  async update(userId: string, productId: string, data: Record<string, unknown>) {
    const artisan = await artesoesRepository.findByUserId(userId);
    const product = await produtosRepository.findById(productId);
    if (!product || product.artisanId !== artisan?.id) {
      throw new AppError(404, 'Produto não encontrado.');
    }

    const { category, ...rest } = data;
    const updated = await produtosRepository.updateById(product.id, {
      ...rest,
      ...(typeof category === 'string' ? { category: categoryMap[category] } : {}),
    });
    await invalidateCatalogCache(product.id);
    if (data.mainImage || data.additionalImages) {
      enqueueProductImageProcessing({
        productId: updated.id,
        mainImage: updated.mainImage,
        additionalImages: updated.additionalImages,
      });
    }
    return mapPublicProduct(updated);
  },

  async remove(userId: string, role: string, productId: string) {
    const artisan = await artesoesRepository.findByUserId(userId);
    const product = await produtosRepository.findById(productId);
    if (!product || (role === 'ARTISAN' && product.artisanId !== artisan?.id)) {
      throw new AppError(404, 'Produto não encontrado.');
    }
    await produtosRepository.deleteById(product.id);
    await invalidateCatalogCache(product.id);
  },
};
