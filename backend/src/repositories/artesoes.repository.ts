import { prisma } from '../config/database';

export const artesoesRepository = {
  findActiveWithProducts() {
    return prisma.artisan.findMany({
      where: { status: 'ACTIVE' },
      include: { products: true },
      orderBy: { name: 'asc' },
    });
  },

  findByIdWithProducts(id: string) {
    return prisma.artisan.findUnique({
      where: { id },
      include: { products: true },
    });
  },

  findByUserId(userId: string) {
    return prisma.artisan.findUnique({ where: { userId } });
  },

  findPending() {
    return prisma.artisan.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
  },

  findByIdWithUser(id: string) {
    return prisma.artisan.findUnique({
      where: { id },
      include: { user: { select: { name: true, email: true } } },
    });
  },

  updatePendingModeration(id: string, status: 'ACTIVE' | 'REJECTED', rejectionReason: string | null) {
    return prisma.artisan.updateMany({
      where: { id, status: 'PENDING' },
      data: { status, rejectionReason },
    });
  },

  findById(id: string) {
    return prisma.artisan.findUnique({ where: { id } });
  },

  updateProfileWithUser(userId: string, data: Record<string, unknown>, name?: string, phone?: string) {
    return prisma.$transaction(async (tx) => {
      const updatedArtisan = await tx.artisan.update({
        where: { userId },
        data,
      });
      if (name !== undefined || phone !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(name !== undefined ? { name } : {}),
            ...(phone !== undefined ? { phone } : {}),
          },
        });
      }
      return updatedArtisan;
    });
  },
};
