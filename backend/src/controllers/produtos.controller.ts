import { NextFunction, Request, Response } from 'express';
import { produtosService } from '../services/produtos.service';
import { productSchema, productUpdateSchema } from '../validators/produto.schema';

export const produtosController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const { items, cacheHit } = await produtosService.list(category, search);
      res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
      res.json(items);
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { item, cacheHit } = await produtosService.getById(String(req.params.id));
      res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
      res.json(item);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const data = productSchema.parse(req.body);
      const created = await produtosService.create(req.auth!.sub, data);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const data = productUpdateSchema.parse(req.body);
      const updated = await produtosService.update(req.auth!.sub, String(req.params.id), data);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await produtosService.remove(req.auth!.sub, req.auth!.role, String(req.params.id));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
};
