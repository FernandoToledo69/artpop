import { Router } from 'express';
import { artesoesController } from '../controllers/artesoes.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';

export const artisanRoutes = Router();

artisanRoutes.get('/', artesoesController.list);
artisanRoutes.get('/:id', artesoesController.getById);
artisanRoutes.patch('/perfil', authMiddleware, roleMiddleware('ARTISAN'), artesoesController.updateProfile);
