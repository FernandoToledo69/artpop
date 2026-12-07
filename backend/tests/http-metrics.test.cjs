const test = require('node:test');
const assert = require('node:assert/strict');
const { HttpMetricsCollector } = require('../dist/utils/http-metrics.js');

test('HTTP metrics calculate p95 latency and server error rate within a five-minute window', () => {
  const collector = new HttpMetricsCollector();
  const now = Date.now();
  for (let index = 1; index <= 20; index += 1) {
    collector.record({
      timestamp: now,
      durationMs: index * 10,
      statusCode: index === 20 ? 500 : index === 19 ? 404 : 200,
    });
  }

  const metrics = collector.getMetrics(now);
  assert.equal(metrics.totalRequests, 20);
  assert.equal(metrics.serverErrors, 1);
  assert.equal(metrics.errorRatePercent, 5);
  assert.equal(metrics.p95LatencyMs, 190);

  const expiredMetrics = collector.getMetrics(now + 5 * 60 * 1000 + 1);
  assert.equal(expiredMetrics.totalRequests, 0);
  assert.equal(expiredMetrics.p95LatencyMs, null);
});
