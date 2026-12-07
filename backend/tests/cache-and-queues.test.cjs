const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');

const {
  getCachedCatalog,
  setCachedCatalog,
  getCachedProduct,
  setCachedProduct,
  getCachedRecommendations,
  setCachedRecommendations,
  invalidateCatalogCache,
} = require('../dist/cache/catalog.cache.js');
const {
  cacheClient,
  encodeRespCommand,
  parseRespReply,
  RedisRespClient,
} = require('../dist/cache/redis.client.js');
const { AsyncQueue } = require('../dist/queues/queue.client.js');
const { enqueueOrderCreated, orderQueue } = require('../dist/queues/order.queue.js');
const { getRecentNotifications, notificationQueue } = require('../dist/queues/notification.queue.js');
const { summarizeProductImages } = require('../dist/jobs/processImages.job.js');

test('cache armazena catálogo, produto e recomendações e invalida corretamente', async () => {
  await cacheClient.clear();
  const demoList = [{ id: 'p1', title: 'Vaso' }];
  await setCachedCatalog(demoList, 'ceramica', 'vaso');
  await setCachedProduct('p1', demoList[0]);
  await setCachedRecommendations(demoList, 'p1');

  assert.deepEqual(await getCachedCatalog('ceramica', 'vaso'), demoList);
  assert.deepEqual(await getCachedProduct('p1'), demoList[0]);
  assert.deepEqual(await getCachedRecommendations('p1'), demoList);

  await invalidateCatalogCache('p1');
  assert.equal(await getCachedCatalog('ceramica', 'vaso'), null);
  assert.equal(await getCachedProduct('p1'), null);
  assert.equal(await getCachedRecommendations('p1'), null);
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
  const metrics = await queue.getMetrics();
  assert.equal(metrics.enqueued, 1);
  assert.equal(metrics.processed, 1);
  assert.equal(metrics.failed, 0);
});

test('orderQueue invalida cache do produto e dispara notificação assíncrona', async () => {
  await cacheClient.clear();
  await setCachedProduct('prod-99', { id: 'prod-99', stock: 3 });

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

  assert.equal(await getCachedProduct('prod-99'), null);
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

test('RedisRespClient comunica via protocolo RESP2 para cache e filas', async () => {
  const store = new Map();
  const lists = new Map();
  const mockServer = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length > 0) {
        const parsed = parseRespReply(buffer, 0);
        if (!parsed) break;
        buffer = buffer.subarray(parsed.nextOffset);
        const [cmd, ...args] = parsed.value;
        const upper = String(cmd).toUpperCase();
        if (upper === 'SET') {
          store.set(args[0], args[1]);
          socket.write('+OK\r\n');
        } else if (upper === 'GET') {
          const val = store.get(args[0]);
          socket.write(val === undefined ? '$-1\r\n' : `$${Buffer.byteLength(val)}\r\n${val}\r\n`);
        } else if (upper === 'RPUSH') {
          const list = lists.get(args[0]) ?? [];
          list.push(args[1]);
          lists.set(args[0], list);
          socket.write(`:${list.length}\r\n`);
        } else if (upper === 'LPOP') {
          const list = lists.get(args[0]) ?? [];
          const item = list.shift();
          socket.write(item === undefined ? '$-1\r\n' : `$${Buffer.byteLength(item)}\r\n${item}\r\n`);
        } else if (upper === 'INCR') {
          const value = Number(store.get(args[0]) ?? 0) + 1;
          store.set(args[0], String(value));
          socket.write(`:${value}\r\n`);
        } else {
          socket.write('+OK\r\n');
        }
      }
    });
  });

  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const { port } = mockServer.address();

  try {
    const encoded = encodeRespCommand(['GET', 'chave']);
    assert.ok(encoded.startsWith('*2\r\n$3\r\nGET\r\n'));

    const client = new RedisRespClient(`redis://127.0.0.1:${port}`);
    await client.set('catalog:test', { ok: true }, 5000);
    assert.deepEqual(await client.get('catalog:test'), { ok: true });

    await client.rpush('queue:orders', JSON.stringify({ id: 'o1' }));
    assert.equal(await client.lpop('queue:orders'), JSON.stringify({ id: 'o1' }));
    assert.equal(await client.lpop('queue:orders'), null);
    await client.incrementCounter('queue:metrics:orders:processed');
    assert.equal(await client.getCounter('queue:metrics:orders:processed'), 1);
  } finally {
    await new Promise((resolve) => mockServer.close(resolve));
  }
});
