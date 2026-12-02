import { usuariosRepository } from '../repositories/usuarios.repository';
import { AppError } from '../utils/AppError';

export const usuariosService = {
  async getProfile(userId: string) {
    const user = await usuariosRepository.findByIdWithArtisan(userId);
    if (!user) throw new AppError(404, 'Usuário não encontrado.');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role.toLowerCase(),
      cpfLast4: user.cpfLast4,
      artisan: user.artisan,
    };
  },

  async updateProfile(userId: string, data: { name?: string; phone?: string }) {
    const user = await usuariosRepository.updateProfile(userId, data);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      artisan: user.artisan,
    };
  },
};
