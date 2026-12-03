const test = require('node:test');
const assert = require('node:assert/strict');
const { getSystemMetrics } = require('../dist/utils/system-metrics.js');

test('system metrics report bounded usage and available capacity', async () => {
  const metrics = await getSystemMetrics();

  assert.ok(metrics.operatingSystem.platform);
  assert.ok(metrics.cpu.cores > 0);
  assert.ok(metrics.memory.totalBytes > 0);
  assert.equal(metrics.memory.usedBytes + metrics.memory.availableBytes, metrics.memory.totalBytes);
  assert.ok(metrics.storage.totalBytes > 0);
  assert.equal(metrics.storage.usedBytes + metrics.storage.availableBytes, metrics.storage.totalBytes);
  for (const usage of [metrics.cpu.usagePercent, metrics.memory.usagePercent, metrics.storage.usagePercent]) {
    assert.ok(Number.isFinite(usage));
    assert.ok(usage >= 0 && usage <= 100);
  }
});
