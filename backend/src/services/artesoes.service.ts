import { Prisma } from '@prisma/client';
import { invalidateCatalogCache, invalidateIndicatorsCache } from '../cache/catalog.cache';
import { enqueueNotification } from '../queues/notification.queue';
import { artesoesRepository } from '../repositories/artesoes.repository';
import { AppError } from '../utils/AppError';
import { sendArtisanRejectionEmail } from './email.service';

type ArtisanWithProducts = Prisma.ArtisanGetPayload<{ include: { products: true } }>;

function mapPublicArtisan(artisan: ArtisanWithProducts) {
  return {
    id: artisan.id,
    name: artisan.name,
    city: artisan.city,
    state: artisan.state,
    phone: artisan.phone,
    bio: artisan.bio,
    avatarImage: artisan.avatarImage,
    products: artisan.products.map((product) => ({
      id: product.id,
      title: product.title,
      technique: product.technique,
      price: Number(product.price),
      stock: product.stock,
      mainImage: product.mainImage,
      additionalImages: product.additionalImages,
    })),
  };
}

export const artesoesService = {
  async listPublic() {
    const artisans = await artesoesRepository.findActiveWithProducts();
    return artisans.map(mapPublicArtisan);
  },

  async getPublicById(id: string) {
    const artisan = await artesoesRepository.findByIdWithProducts(id);
    if (!artisan || artisan.status !== 'ACTIVE') {
      throw new AppError(404, 'Artesão não encontrado.');
    }
    return mapPublicArtisan(artisan);
  },

  async updateOwnProfile(userId: string, data: Record<string, unknown> & { name?: string; phone?: string }) {
    const updated = await artesoesRepository.updateProfileWithUser(userId, data, data.name, data.phone);
    await invalidateCatalogCache();
    return updated;
  },

  async listPending() {
    return artesoesRepository.findPending();
  },

  async moderate(artisanId: string, data: { status: 'ACTIVE' } | { status: 'REJECTED'; reason: string }) {
    const artisan = await artesoesRepository.findByIdWithUser(artisanId);
    if (!artisan) throw new AppError(404, 'Cadastro de artesão não encontrado.');
    if (artisan.status !== 'PENDING') throw new AppError(409, 'Este cadastro já foi moderado.');

    if (data.status === 'REJECTED') {
      await sendArtisanRejectionEmail(artisan.user.email, artisan.name, data.reason);
    }

    const result = await artesoesRepository.updatePendingModeration(
      artisan.id,
      data.status,
      data.status === 'REJECTED' ? data.reason : null,
    );
    if (result.count === 0) throw new AppError(409, 'Este cadastro já foi moderado.');

    const updated = await artesoesRepository.findById(artisan.id);
    await Promise.all([invalidateCatalogCache(), invalidateIndicatorsCache()]);
    if (data.status === 'ACTIVE') {
      enqueueNotification({
        type: 'ARTISAN_APPROVED',
        recipientEmail: artisan.user.email,
        recipientName: artisan.name,
        referenceId: artisan.id,
        summary: 'Cadastro de artesão aprovado pela curadoria.',
      });
    }
    return updated;
  },
};
