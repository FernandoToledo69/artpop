import { Router } from 'express';
import { favoritosController } from '../controllers/favoritos.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export const favoriteRoutes = Router();
favoriteRoutes.use(authMiddleware);

favoriteRoutes.get('/', favoritosController.list);
favoriteRoutes.put('/:productId', favoritosController.toggle);
