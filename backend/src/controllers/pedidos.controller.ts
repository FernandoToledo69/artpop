import { NextFunction, Request, Response } from 'express';
import { pedidosService } from '../services/pedidos.service';
import { checkoutSchema, orderStatusSchema } from '../validators/pedido.schema';

export const pedidosController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await pedidosService.list(req.auth!.sub, req.auth!.role));
    } catch (error) {
      next(error);
    }
  },

  async listByArtisan(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await pedidosService.listByArtisan(req.auth!.sub));
    } catch (error) {
      next(error);
    }
  },

  async checkout(req: Request, res: Response, next: NextFunction) {
    try {
      const data = checkoutSchema.parse(req.body);
      const order = await pedidosService.checkout(req.auth!.sub, data);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = orderStatusSchema.parse(req.body);
      const updated = await pedidosService.updateStatus(
        req.auth!.sub,
        req.auth!.role,
        String(req.params.id),
        data.status,
      );
      res.json(updated);
    } catch (error) {
      next(error);
    }
  },
};
