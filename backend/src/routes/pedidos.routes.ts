import { Router } from 'express';
import { pedidosController } from '../controllers/pedidos.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';

export const orderRoutes = Router();
orderRoutes.use(authMiddleware);

orderRoutes.get('/', pedidosController.list);
orderRoutes.get('/artesao', roleMiddleware('ARTISAN'), pedidosController.listByArtisan);
orderRoutes.post('/checkout', pedidosController.checkout);
orderRoutes.patch('/:id/status', roleMiddleware('ARTISAN', 'ADMIN'), pedidosController.updateStatus);
