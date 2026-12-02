import { ProductCategory } from '@prisma/client';
import { prisma } from '../config/database';

export const produtosRepository = {
  findActiveCatalog(category?: ProductCategory, search?: string) {
    return prisma.product.findMany({
      where: {
        artisan: { is: { status: 'ACTIVE' } },
        ...(category ? { category } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { technique: { contains: search, mode: 'insensitive' } },
                { artisan: { city: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: { artisan: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  findActiveById(id: string) {
    return prisma.product.findFirst({
      where: { id, artisan: { is: { status: 'ACTIVE' } } },
      include: { artisan: true },
    });
  },

  findById(id: string) {
    return prisma.product.findUnique({ where: { id }, include: { artisan: true } });
  },

  findCandidatesExcluding(excludeId?: string) {
    return prisma.product.findMany({
      where: {
        artisan: { is: { status: 'ACTIVE' } },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      include: { artisan: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  create(data: {
    title: string;
    category: ProductCategory;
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
    artisanId: string;
  }) {
    return prisma.product.create({ data, include: { artisan: true } });
  },

  updateById(id: string, data: Record<string, unknown>) {
    return prisma.product.update({
      where: { id },
      data,
      include: { artisan: true },
    });
  },

  deleteById(id: string) {
    return prisma.product.delete({ where: { id } });
  },
};
