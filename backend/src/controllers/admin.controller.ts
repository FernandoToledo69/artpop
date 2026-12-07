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
import { httpMetricsCollector } from '../utils/http-metrics';
import { getDependencyHealth } from '../services/monitoring.service';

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

  async sistema(_req: Request, res: Response, next: NextFunction) {
    try {
      const queues = await Promise.all([
        orderQueue.getMetrics(),
        notificationQueue.getMetrics(),
        imageProcessingQueue.getMetrics(),
      ]);
      res.json({
        cache: getCacheStats(),
        queues,
        recentNotifications: getRecentNotifications(),
      });
    } catch (error) {
      next(error);
    }
  },

  async monitoramento(_req: Request, res: Response, next: NextFunction) {
    try {
      const [dependencies, queues] = await Promise.all([
        getDependencyHealth(),
        Promise.all([
          orderQueue.getMetrics(),
          notificationQueue.getMetrics(),
          imageProcessingQueue.getMetrics(),
        ]),
      ]);
      const dependencyStatuses = Object.values(dependencies).map(({ status }) => status);
      const overallStatus = dependencies.database.status === 'unhealthy'
        ? 'unhealthy'
        : dependencyStatuses.every((status) => status === 'healthy') ? 'healthy' : 'degraded';

      res.json({
        capturedAt: new Date().toISOString(),
        api: {
          status: 'online',
          overallStatus,
          uptimeSeconds: process.uptime(),
          http: httpMetricsCollector.getMetrics(),
        },
        dependencies,
        queues,
      });
    } catch (error) {
      next(error);
    }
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
