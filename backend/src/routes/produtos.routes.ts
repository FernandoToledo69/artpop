import { Router } from 'express';
import { produtosController } from '../controllers/produtos.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';

export const productRoutes = Router();

productRoutes.get('/', produtosController.list);
productRoutes.get('/:id', produtosController.getById);
productRoutes.post('/', authMiddleware, roleMiddleware('ARTISAN'), produtosController.create);
productRoutes.patch('/:id', authMiddleware, roleMiddleware('ARTISAN'), produtosController.update);
productRoutes.delete('/:id', authMiddleware, roleMiddleware('ARTISAN', 'ADMIN'), produtosController.remove);
