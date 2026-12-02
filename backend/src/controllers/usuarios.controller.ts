import { NextFunction, Request, Response } from 'express';
import { usuarioService } from '../services/usuario.service';
import { userProfileUpdateSchema } from '../validators/usuario.schema';

export const usuariosController = {
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await usuarioService.getProfile(req.auth!.sub));
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = userProfileUpdateSchema.parse(req.body);
      res.json(await usuarioService.updateProfile(req.auth!.sub, data));
    } catch (error) {
      next(error);
    }
  },
};
