import { Router } from 'express';
import { recomendacoesController } from '../controllers/recomendacoes.controller';

export const recommendationRoutes = Router();

recommendationRoutes.get('/', recomendacoesController.list);
