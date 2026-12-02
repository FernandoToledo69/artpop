import { NextFunction, Request, Response } from 'express';
import { recomendacoesService } from '../services/recomendacoes.service';

export const recomendacoesController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
      const { items, cacheHit } = await recomendacoesService.list(productId);
      res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
      res.json(items);
    } catch (error) {
      next(error);
    }
  },
};
