import { z } from 'zod';

export const cartQuantitySchema = z.object({
  quantity: z.coerce.number().int().positive(),
});

export const checkoutSchema = z.object({
  couponCode: z.string().optional(),
  shipping: z.object({
    name: z.string(),
    price: z.number().nonnegative(),
    deliveryTime: z.string(),
  }).optional(),
  payment: z.object({
    brand: z.enum(['Visa', 'Mastercard', 'Elo', 'Cartão', 'Pix']),
    last4: z.string(),
  }),
});

export const orderStatusSchema = z.object({
  status: z.enum(['Pendente', 'Enviado', 'Concluído', 'Cancelado']),
});
