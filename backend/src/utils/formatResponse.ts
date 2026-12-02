import { Prisma } from '@prisma/client';

export type ProductWithArtisan = Prisma.ProductGetPayload<{ include: { artisan: true } }>;

export interface PublicProductDTO {
  id: string;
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
  shippingMeasurementsEstimated: boolean;
  createdAt: string;
  artisanId: string;
  artisanName: string;
  artisanCity: string;
  artisanBio: string;
}

export function mapPublicProduct(product: ProductWithArtisan): PublicProductDTO {
  return {
    id: product.id,
    title: product.title,
    category: product.category.toLowerCase(),
    technique: product.technique,
    description: product.description,
    price: Number(product.price),
    stock: product.stock,
    weightKg: product.weightKg,
    lengthCm: product.lengthCm,
    widthCm: product.widthCm,
    heightCm: product.heightCm,
    mainImage: product.mainImage,
    additionalImages: product.additionalImages,
    shippingMeasurementsEstimated: product.shippingEstimated,
    createdAt: product.createdAt.toISOString(),
    artisanId: product.artisanId,
    artisanName: product.artisan.name,
    artisanCity: product.artisan.city,
    artisanBio: product.artisan.bio,
  };
}
