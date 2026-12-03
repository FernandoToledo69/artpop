import { NextFunction, Request, Response } from 'express';
import { getCacheStats, getCachedIndicators } from '../cache/catalog.cache';
import { imageProcessingQueue } from '../jobs/processImages.job';
import { AdminIndicators, refreshAdminIndicators } from '../jobs/updateIndicators.job';
import { getRecentNotifications, notificationQueue } from '../queues/notification.queue';
import { orderQueue } from '../queues/order.queue';
import { artesoesService } from '../services/artesoes.service';
import { pedidosService } from '../services/pedidos.service';
import { artisanModerationSchema } from '../validators/usuario.schema';
import { getSystemMetrics } from '../utils/system-metrics';

export const adminController = {
  async indicadores(_req: Request, res: Response, next: NextFunction) {
    try {
      const cached = await getCachedIndicators<AdminIndicators>();
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cached);
        return;
      }
      const indicators = await refreshAdminIndicators();
      res.setHeader('X-Cache', 'MISS');
      res.json(indicators);
    } catch (error) {
      next(error);
    }
  },

  sistema(_req: Request, res: Response) {
    res.json({
      cache: getCacheStats(),
      queues: [
        orderQueue.getMetrics(),
        notificationQueue.getMetrics(),
        imageProcessingQueue.getMetrics(),
      ],
      recentNotifications: getRecentNotifications(),
    });
  },

  async recursos(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await getSystemMetrics());
    } catch (error) {
      next(error);
    }
  },

  async pedidos(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await pedidosService.listAllForAdmin());
    } catch (error) {
      next(error);
    }
  },

  async pendentes(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await artesoesService.listPending());
    } catch (error) {
      next(error);
    }
  },

  async moderar(req: Request, res: Response, next: NextFunction) {
    try {
      const data = artisanModerationSchema.parse(req.body);
      res.json(await artesoesService.moderate(String(req.params.id), data));
    } catch (error) {
      next(error);
    }
  },
};
