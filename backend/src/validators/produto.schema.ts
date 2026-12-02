import { z } from 'zod';

export const productSchema = z.object({
  title: z.string().trim().min(2),
  category: z.enum(['ceramica', 'madeira', 'textil', 'joalheria', 'outros']),
  technique: z.string().trim().min(1),
  description: z.string().trim().min(1),
  price: z.coerce.number().positive(),
  stock: z.coerce.number().int().nonnegative(),
  weightKg: z.coerce.number().positive(),
  lengthCm: z.coerce.number().positive(),
  widthCm: z.coerce.number().positive(),
  heightCm: z.coerce.number().positive(),
  mainImage: z.string().trim().min(1),
  additionalImages: z.array(z.string()).default([]),
  shippingEstimated: z.boolean().optional(),
});

export const productUpdateSchema = productSchema.partial();

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(1000),
});
