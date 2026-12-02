import { Router } from 'express';
import { usuariosController } from '../controllers/usuarios.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export const userRoutes = Router();
userRoutes.use(authMiddleware);

userRoutes.get('/perfil', usuariosController.getProfile);
userRoutes.patch('/perfil', usuariosController.updateProfile);
