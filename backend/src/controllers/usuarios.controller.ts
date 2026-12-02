import { NextFunction, Request, Response } from 'express';
import { usuariosService } from '../services/usuarios.service';
import { userProfileUpdateSchema } from '../validators/usuario.schema';

export const usuariosController = {
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await usuariosService.getProfile(req.auth!.sub));
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = userProfileUpdateSchema.parse(req.body);
      res.json(await usuariosService.updateProfile(req.auth!.sub, data));
    } catch (error) {
      next(error);
    }
  },
};
