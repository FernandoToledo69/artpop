import { NextFunction, Request, Response } from 'express';
import { artesoesService } from '../services/artesoes.service';
import { artisanProfileUpdateSchema } from '../validators/usuario.schema';

export const artesoesController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await artesoesService.listPublic());
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await artesoesService.getPublicById(String(req.params.id)));
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = artisanProfileUpdateSchema.parse(req.body);
      res.json(await artesoesService.updateOwnProfile(req.auth!.sub, data));
    } catch (error) {
      next(error);
    }
  },
};
