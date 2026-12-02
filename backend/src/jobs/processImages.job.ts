import { AsyncQueue } from '../queues/queue.client';
import { logger } from '../utils/logger';

export interface ProcessImagesJobPayload {
  productId: string;
  mainImage: string;
  additionalImages: string[];
}

export interface ProcessedImageSummary {
  productId: string;
  totalImages: number;
  estimatedBytes: number;
  validCount: number;
}

function isSupportedImageSource(source: string): boolean {
  const trimmed = source.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

export function summarizeProductImages(payload: ProcessImagesJobPayload): ProcessedImageSummary {
  const images = [payload.mainImage, ...payload.additionalImages].filter(Boolean);
  const estimatedBytes = images.reduce((total, img) => total + Buffer.byteLength(img, 'utf8'), 0);
  const validCount = images.filter(isSupportedImageSource).length;
  return {
    productId: payload.productId,
    totalImages: images.length,
    estimatedBytes,
    validCount,
  };
}

export const imageProcessingQueue = new AsyncQueue<ProcessImagesJobPayload>(
  'process-images',
  async (payload) => {
    const summary = summarizeProductImages(payload);
    logger.info('Imagens do produto validadas em segundo plano', { ...summary });
  },
);

export function enqueueProductImageProcessing(payload: ProcessImagesJobPayload) {
  return imageProcessingQueue.enqueue(payload);
}
