const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {
  ContainerMemoryEventMonitor,
  getProcessMemoryMetrics,
  getSystemMetrics,
  readContainerMemoryMetrics,
} = require('../dist/utils/system-metrics.js');

test('system metrics report bounded usage and available capacity', async () => {
  const metrics = await getSystemMetrics();

  assert.ok(metrics.operatingSystem.platform);
  assert.ok(metrics.cpu.cores > 0);
  assert.ok(metrics.memory.totalBytes > 0);
  assert.equal(metrics.memory.usedBytes + metrics.memory.availableBytes, metrics.memory.totalBytes);
  assert.ok(metrics.processMemory.rssBytes > 0);
  assert.ok(metrics.processMemory.heapTotalBytes >= metrics.processMemory.heapUsedBytes);
  if (process.platform !== 'linux') {
    assert.equal(metrics.containerMemory.supported, false);
  } else if (metrics.containerMemory.supported) {
    assert.ok(metrics.containerMemory.currentBytes >= 0);
    assert.ok(metrics.containerMemory.limitBytes === null || metrics.containerMemory.limitBytes > 0);
  } else {
    assert.match(metrics.containerMemory.reason, /cgroup v2/);
  }
  assert.ok(metrics.storage.totalBytes > 0);
  assert.equal(metrics.storage.usedBytes + metrics.storage.availableBytes, metrics.storage.totalBytes);
  for (const usage of [metrics.cpu.usagePercent, metrics.memory.usagePercent, metrics.storage.usagePercent]) {
    assert.ok(Number.isFinite(usage));
    assert.ok(usage >= 0 && usage <= 100);
  }
});

test('container memory metrics read cgroup v2 limits and OOM counters', async (context) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'artpop-cgroup-'));
  context.after(() => fs.rm(root, { recursive: true, force: true }));
  await Promise.all([
    fs.writeFile(path.join(root, 'memory.current'), '536870912\n'),
    fs.writeFile(path.join(root, 'memory.max'), '1073741824\n'),
    fs.writeFile(path.join(root, 'memory.events'), 'low 0\nhigh 2\nmax 1\noom 1\noom_kill 1\n'),
  ]);

  const metrics = await readContainerMemoryMetrics(root, 'linux');
  assert.equal(metrics.supported, true);
  assert.equal(metrics.currentBytes, 536870912);
  assert.equal(metrics.limitBytes, 1073741824);
  assert.equal(metrics.usagePercent, 50);
  assert.deepEqual(metrics.events, { high: 2, max: 1, oom: 1, oomKill: 1 });
});

test('container memory metrics accept an unlimited cgroup and omit the percentage', async (context) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'artpop-unlimited-cgroup-'));
  context.after(() => fs.rm(root, { recursive: true, force: true }));
  await Promise.all([
    fs.writeFile(path.join(root, 'memory.current'), '2048\n'),
    fs.writeFile(path.join(root, 'memory.max'), 'max\n'),
    fs.writeFile(path.join(root, 'memory.events'), 'oom 0\noom_kill 0\n'),
  ]);

  const metrics = await readContainerMemoryMetrics(root, 'linux');
  assert.equal(metrics.supported, true);
  assert.equal(metrics.currentBytes, 2048);
  assert.equal(metrics.limitBytes, null);
  assert.equal(metrics.usagePercent, null);
});

test('cgroup metrics report unsupported platforms and missing v2 files explicitly', async (context) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'artpop-no-cgroup-'));
  context.after(() => fs.rm(root, { recursive: true, force: true }));

  const unsupportedPlatform = await readContainerMemoryMetrics(root, 'win32');
  assert.equal(unsupportedPlatform.supported, false);
  assert.match(unsupportedPlatform.reason, /Linux/);

  const missingFiles = await readContainerMemoryMetrics(root, 'linux');
  assert.equal(missingFiles.supported, false);
  assert.match(missingFiles.reason, /not available/);
});

test('invalid cgroup values fail explicitly instead of returning misleading metrics', async (context) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'artpop-invalid-cgroup-'));
  context.after(() => fs.rm(root, { recursive: true, force: true }));
  await Promise.all([
    fs.writeFile(path.join(root, 'memory.current'), 'not-a-number\n'),
    fs.writeFile(path.join(root, 'memory.max'), '1024\n'),
    fs.writeFile(path.join(root, 'memory.events'), 'oom_kill 0\n'),
  ]);

  await assert.rejects(readContainerMemoryMetrics(root, 'linux'), /Invalid cgroup counter/);
});

test('memory monitor logs threshold crossings, recovery and new OOM kills once', () => {
  const warnings = [];
  const information = [];
  const monitor = new ContainerMemoryEventMonitor(
    85,
    (message, context) => warnings.push({ message, context }),
    (message, context) => information.push({ message, context }),
  );
  const processMemory = getProcessMemoryMetrics();
  const metrics = (usagePercent, oomKill) => ({
    supported: true,
    currentBytes: 900,
    limitBytes: 1000,
    usagePercent,
    events: { high: 0, max: 0, oom: oomKill, oomKill },
  });

  monitor.observe('backend', metrics(86, 0), processMemory);
  monitor.observe('backend', metrics(90, 0), processMemory);
  monitor.observe('backend', metrics(80, 0), processMemory);
  monitor.observe('backend', metrics(80, 1), processMemory);

  assert.equal(warnings.filter((entry) => entry.message.includes('threshold')).length, 1);
  assert.equal(warnings.filter((entry) => entry.message.includes('OOM kill')).length, 1);
  assert.equal(information.length, 1);
});

test('memory monitor reports OOM kills already present when a service starts', () => {
  const warnings = [];
  const monitor = new ContainerMemoryEventMonitor(
    85,
    (message, context) => warnings.push({ message, context }),
  );
  monitor.observe('worker', {
    supported: true,
    currentBytes: 100,
    limitBytes: 1000,
    usagePercent: 10,
    events: { high: 0, max: 0, oom: 1, oomKill: 1 },
  }, getProcessMemoryMetrics());

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].context.detectedAtStartup, true);
});
