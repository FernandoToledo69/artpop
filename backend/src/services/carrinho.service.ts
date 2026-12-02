import { carrinhoRepository } from '../repositories/carrinho.repository';
import { produtosRepository } from '../repositories/produtos.repository';
import { usuariosRepository } from '../repositories/usuarios.repository';
import { AppError } from '../utils/AppError';

export const carrinhoService = {
  async list(userId: string) {
    const items = await carrinhoRepository.findItemsByUserId(userId);
    return items.map((item) => ({
      id: item.product.id,
      title: item.product.title,
      artisanName: item.product.artisan.name,
      artisanId: item.product.artisanId,
      artisanCity: item.product.artisan.city,
      price: Number(item.product.price),
      quantity: item.quantity,
      stock: item.product.stock,
      weightKg: item.product.weightKg,
      lengthCm: item.product.lengthCm,
      widthCm: item.product.widthCm,
      heightCm: item.product.heightCm,
      category: item.product.category.toLowerCase(),
      mainImage: item.product.mainImage,
    }));
  },

  async upsert(userId: string, productId: string, quantity: number) {
    const product = await produtosRepository.findById(productId);
    if (!product) throw new AppError(404, 'Produto não encontrado.');
    if (quantity > product.stock) throw new AppError(409, 'Quantidade maior que o estoque disponível.');
    const buyer = await usuariosRepository.findByIdWithArtisan(userId);
    if (buyer?.artisan?.id === product.artisanId) {
      throw new AppError(403, 'Você não pode comprar sua própria obra.');
    }
    await carrinhoRepository.upsertItem(userId, product.id, quantity);
  },

  async remove(userId: string, productId: string) {
    await carrinhoRepository.removeItem(userId, productId);
  },

  async clear(userId: string) {
    await carrinhoRepository.clearUserCart(userId);
  },
};
