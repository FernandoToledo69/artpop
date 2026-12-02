const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getCachedCatalog,
  setCachedCatalog,
  getCachedProduct,
  setCachedProduct,
  getCachedRecommendations,
  setCachedRecommendations,
  invalidateCatalogCache,
} = require('../dist/cache/catalog.cache.js');
const { cacheClient } = require('../dist/cache/redis.client.js');
const { AsyncQueue } = require('../dist/queues/queue.client.js');
const { enqueueOrderCreated, orderQueue } = require('../dist/queues/order.queue.js');
const { getRecentNotifications, notificationQueue } = require('../dist/queues/notification.queue.js');
const { summarizeProductImages } = require('../dist/jobs/processImages.job.js');

test('cache armazena catálogo, produto e recomendações e invalida corretamente', () => {
  cacheClient.clear();
  const demoList = [{ id: 'p1', title: 'Vaso' }];
  setCachedCatalog(demoList, 'ceramica', 'vaso');
  setCachedProduct('p1', demoList[0]);
  setCachedRecommendations(demoList, 'p1');

  assert.deepEqual(getCachedCatalog('ceramica', 'vaso'), demoList);
  assert.deepEqual(getCachedProduct('p1'), demoList[0]);
  assert.deepEqual(getCachedRecommendations('p1'), demoList);

  invalidateCatalogCache('p1');
  assert.equal(getCachedCatalog('ceramica', 'vaso'), null);
  assert.equal(getCachedProduct('p1'), null);
  assert.equal(getCachedRecommendations('p1'), null);
});

test('AsyncQueue processa tarefas em segundo plano e contabiliza retentativas', async () => {
  let attempts = 0;
  const processed = [];
  const queue = new AsyncQueue('test-queue', async (item) => {
    attempts += 1;
    if (attempts === 1) throw new Error('Falha transitória simulada');
    processed.push(item);
  });

  queue.enqueue({ id: 'job-1' });
  await queue.waitUntilIdle();

  assert.deepEqual(processed, [{ id: 'job-1' }]);
  const metrics = queue.getMetrics();
  assert.equal(metrics.enqueued, 1);
  assert.equal(metrics.processed, 1);
  assert.equal(metrics.failed, 0);
});

test('orderQueue invalida cache do produto e dispara notificação assíncrona', async () => {
  cacheClient.clear();
  setCachedProduct('prod-99', { id: 'prod-99', stock: 3 });

  enqueueOrderCreated({
    orderId: 'ord-1',
    orderNumber: 'PED-12345678',
    userId: 'user-1',
    buyerName: 'Maria',
    buyerEmail: 'maria@example.com',
    total: 150.5,
    productIds: ['prod-99'],
  });

  await orderQueue.waitUntilIdle();
  await notificationQueue.waitUntilIdle();

  assert.equal(getCachedProduct('prod-99'), null);
  const notifications = getRecentNotifications();
  const match = notifications.find((n) => n.referenceId === 'PED-12345678');
  assert.ok(match);
  assert.equal(match.type, 'ORDER_CREATED');
  assert.equal(match.recipientName, 'Maria');
});

test('summarizeProductImages valida fontes suportadas e calcula tamanho', () => {
  const summary = summarizeProductImages({
    productId: 'p-img',
    mainImage: 'https://example.com/foto.jpg',
    additionalImages: ['data:image/png;base64,AAA', 'invalid-src'],
  });

  assert.equal(summary.productId, 'p-img');
  assert.equal(summary.totalImages, 3);
  assert.equal(summary.validCount, 2);
  assert.ok(summary.estimatedBytes > 0);
});
