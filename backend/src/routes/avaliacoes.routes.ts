import { Router } from 'express';
import { avaliacoesController } from '../controllers/avaliacoes.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export const reviewRoutes = Router();

reviewRoutes.get('/', avaliacoesController.list);
reviewRoutes.post('/', authMiddleware, avaliacoesController.create);
