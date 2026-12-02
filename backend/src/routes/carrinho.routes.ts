import { Router } from 'express';
import { carrinhoController } from '../controllers/carrinho.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export const cartRoutes = Router();
cartRoutes.use(authMiddleware);

cartRoutes.get('/', carrinhoController.list);
cartRoutes.put('/:productId', carrinhoController.upsert);
cartRoutes.delete('/:productId', carrinhoController.remove);
cartRoutes.delete('/', carrinhoController.clear);
