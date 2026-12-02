import { favoritosRepository } from '../repositories/favoritos.repository';
import { produtosRepository } from '../repositories/produtos.repository';
import { AppError } from '../utils/AppError';

export const favoritosService = {
  async listIds(userId: string): Promise<string[]> {
    const rows = await favoritosRepository.findProductIdsByUser(userId);
    return rows.map((row) => row.productId);
  },

  async toggle(userId: string, productId: string): Promise<string[]> {
    const product = await produtosRepository.findById(productId);
    if (!product) throw new AppError(404, 'Produto não encontrado.');

    const existing = await favoritosRepository.findUnique(userId, productId);
    if (existing) {
      await favoritosRepository.deleteById(existing.id);
    } else {
      await favoritosRepository.create(userId, productId);
    }
    return this.listIds(userId);
  },
};
