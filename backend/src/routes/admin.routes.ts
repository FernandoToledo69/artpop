import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';

export const adminRoutes = Router();
adminRoutes.use(authMiddleware, roleMiddleware('ADMIN'));

adminRoutes.get('/indicadores', adminController.indicadores);
adminRoutes.get('/sistema', adminController.sistema);
adminRoutes.get('/recursos', adminController.recursos);
adminRoutes.get('/monitoramento', adminController.monitoramento);
adminRoutes.get('/pedidos', adminController.pedidos);
adminRoutes.get('/artesaos/pendentes', adminController.pendentes);
adminRoutes.patch('/artesaos/:id/moderacao', adminController.moderar);
