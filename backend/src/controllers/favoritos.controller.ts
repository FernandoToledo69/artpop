import { NextFunction, Request, Response } from 'express';
import { favoritosService } from '../services/favoritos.service';

export const favoritosController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await favoritosService.listIds(req.auth!.sub));
    } catch (error) {
      next(error);
    }
  },

  async toggle(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await favoritosService.toggle(req.auth!.sub, String(req.params.productId)));
    } catch (error) {
      next(error);
    }
  },
};
