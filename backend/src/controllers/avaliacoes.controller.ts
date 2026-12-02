import { NextFunction, Request, Response } from 'express';
import { avaliacoesService } from '../services/avaliacoes.service';
import { reviewSchema } from '../validators/produto.schema';

export const avaliacoesController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
      res.json(await avaliacoesService.list(productId));
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const data = reviewSchema.parse(req.body);
      res.status(201).json(await avaliacoesService.upsert(req.auth!.sub, data));
    } catch (error) {
      next(error);
    }
  },
};
