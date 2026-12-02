import { z } from 'zod';

export const userProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
});

export const artisanProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  addressNumber: z.string().trim().optional(),
  addressComplement: z.string().trim().optional(),
  bio: z.string().optional(),
  avatarImage: z.string().optional(),
});

export const artisanModerationSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ACTIVE') }),
  z.object({ status: z.literal('REJECTED'), reason: z.string().trim().min(1).max(1000) }),
]);
