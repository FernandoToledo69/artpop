import { avaliacoesRepository } from '../repositories/avaliacoes.repository';

export const avaliacoesService = {
  list(productId?: string) {
    return avaliacoesRepository.findByProduct(productId);
  },

  upsert(userId: string, data: { productId: string; rating: number; comment: string }) {
    return avaliacoesRepository.upsert(userId, data.productId, data.rating, data.comment);
  },
};
