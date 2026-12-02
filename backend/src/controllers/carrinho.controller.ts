import { NextFunction, Request, Response } from 'express';
import { carrinhoService } from '../services/carrinho.service';
import { cartQuantitySchema } from '../validators/pedido.schema';

export const carrinhoController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await carrinhoService.list(req.auth!.sub));
    } catch (error) {
      next(error);
    }
  },

  async upsert(req: Request, res: Response, next: NextFunction) {
    try {
      const { quantity } = cartQuantitySchema.parse(req.body);
      await carrinhoService.upsert(req.auth!.sub, String(req.params.productId), quantity);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await carrinhoService.remove(req.auth!.sub, String(req.params.productId));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },

  async clear(req: Request, res: Response, next: NextFunction) {
    try {
      await carrinhoService.clear(req.auth!.sub);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
};
