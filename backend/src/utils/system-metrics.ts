import { readFile, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import os from 'node:os';
import { logger } from './logger';

export interface ContainerMemoryMetrics {
  supported: boolean;
  reason?: string;
  currentBytes: number | null;
  limitBytes: number | null;
  usagePercent: number | null;
  events: {
    high: number;
    max: number;
    oom: number;
    oomKill: number;
  };
}

export interface ProcessMemoryMetrics {
  rssBytes: number;
  heapUsedBytes: number;
  heapTotalBytes: number;
  externalBytes: number;
  arrayBuffersBytes: number;
}

export interface SystemMetrics {
  capturedAt: string;
  operatingSystem: {
    platform: string;
    release: string;
    hostname: string;
    uptimeSeconds: number;
  };
  cpu: {
    usagePercent: number;
    cores: number;
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
    usagePercent: number;
  };
  containerMemory: ContainerMemoryMetrics;
  processMemory: ProcessMemoryMetrics;
  storage: {
    path: string;
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
    usagePercent: number;
  };
}

interface CpuTimes {
  total: number;
  idle: number;
}

interface ContainerMemorySnapshot {
  currentBytes: number;
  limitBytes: number | null;
  events: ContainerMemoryMetrics['events'];
}

let previousCpuTimes: CpuTimes | undefined;

function readCpuTimes(): CpuTimes {
  return os.cpus().reduce<CpuTimes>((result, cpu) => {
    result.total += Object.values(cpu.times).reduce((total, time) => total + time, 0);
    result.idle += cpu.times.idle;
    return result;
  }, { total: 0, idle: 0 });
}

function percentUsed(used: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, (used / total) * 100));
}

function parseCounter(value: string, name: string): number {
  if (!/^\d+$/.test(value)) throw new Error(`Invalid cgroup counter for ${name}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Cgroup counter is out of range for ${name}.`);
  return parsed;
}

function parseEvents(contents: string): ContainerMemorySnapshot['events'] {
  const counters = new Map<string, number>();
  for (const line of contents.trim().split(/\r?\n/)) {
    if (!line) continue;
    const [name, value, ...extra] = line.trim().split(/\s+/);
    if (!name || value === undefined || extra.length > 0) {
      throw new Error('Invalid cgroup memory.events entry.');
    }
    counters.set(name, parseCounter(value, name));
  }
  return {
    high: counters.get('high') ?? 0,
    max: counters.get('max') ?? 0,
    oom: counters.get('oom') ?? 0,
    oomKill: counters.get('oom_kill') ?? 0,
  };
}

async function readCgroupV2Snapshot(root: string): Promise<ContainerMemorySnapshot> {
  try {
    const [currentValue, limitValue, eventsValue] = await Promise.all([
      readFile(join(root, 'memory.current'), 'utf8'),
      readFile(join(root, 'memory.max'), 'utf8'),
      readFile(join(root, 'memory.events'), 'utf8'),
    ]);
    const currentBytes = parseCounter(currentValue.trim(), 'memory.current');
    const normalizedLimit = limitValue.trim();
    const limitBytes = normalizedLimit === 'max' ? null : parseCounter(normalizedLimit, 'memory.max');
    return {
      currentBytes,
      limitBytes,
      events: parseEvents(eventsValue),
    };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error('The cgroup v2 memory files are not available.');
    }
    throw error;
  }
}

export async function readContainerMemoryMetrics(
  cgroupRoot = '/sys/fs/cgroup',
  platform = process.platform,
): Promise<ContainerMemoryMetrics> {
  if (platform !== 'linux') {
    return {
      supported: false,
      reason: 'Container memory metrics require Linux cgroup v2.',
      currentBytes: null,
      limitBytes: null,
      usagePercent: null,
      events: { high: 0, max: 0, oom: 0, oomKill: 0 },
    };
  }

  try {
    const snapshot = await readCgroupV2Snapshot(cgroupRoot);
    return {
      supported: true,
      currentBytes: snapshot.currentBytes,
      limitBytes: snapshot.limitBytes,
      usagePercent: snapshot.limitBytes === null
        ? null
        : percentUsed(snapshot.currentBytes, snapshot.limitBytes),
      events: snapshot.events,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'The cgroup v2 memory files are not available.') {
      return {
        supported: false,
        reason: error.message,
        currentBytes: null,
        limitBytes: null,
        usagePercent: null,
        events: { high: 0, max: 0, oom: 0, oomKill: 0 },
      };
    }
    throw error;
  }
}

export class ContainerMemoryEventMonitor {
  private lastOomKillCount: number | undefined;
  private highMemoryAlertActive = false;

  constructor(
    private readonly thresholdPercent = 85,
    private readonly writeLog: typeof logger.warn = logger.warn,
    private readonly writeInfo: typeof logger.info = logger.info,
  ) {}

  observe(
    component: string,
    metrics: ContainerMemoryMetrics,
    processMemory: ProcessMemoryMetrics,
  ): void {
    if (!metrics.supported) return;

    if (this.lastOomKillCount === undefined) {
      if (metrics.events.oomKill > 0) {
        this.writeLog('OOM kill recorded by the container cgroup', {
          component,
          oomKillCount: metrics.events.oomKill,
          detectedAtStartup: true,
        });
      }
    } else if (metrics.events.oomKill > this.lastOomKillCount) {
      this.writeLog('New OOM kill event recorded by the container cgroup', {
        component,
        previousCount: this.lastOomKillCount,
        oomKillCount: metrics.events.oomKill,
        addedEvents: metrics.events.oomKill - this.lastOomKillCount,
      });
    }
    this.lastOomKillCount = metrics.events.oomKill;

    if (metrics.usagePercent !== null && metrics.usagePercent >= this.thresholdPercent) {
      if (!this.highMemoryAlertActive) {
        this.writeLog('Container memory usage reached the alert threshold', {
          component,
          usagePercent: Number(metrics.usagePercent.toFixed(2)),
          thresholdPercent: this.thresholdPercent,
          currentBytes: metrics.currentBytes,
          limitBytes: metrics.limitBytes,
          processRssBytes: processMemory.rssBytes,
          processHeapUsedBytes: processMemory.heapUsedBytes,
        });
      }
      this.highMemoryAlertActive = true;
    } else if (this.highMemoryAlertActive) {
      this.writeInfo('Container memory usage returned below the alert threshold', {
        component,
        usagePercent: metrics.usagePercent,
        thresholdPercent: this.thresholdPercent,
      });
      this.highMemoryAlertActive = false;
    }
  }
}

const containerMemoryEventMonitor = new ContainerMemoryEventMonitor();

export function getProcessMemoryMetrics(): ProcessMemoryMetrics {
  const usage = process.memoryUsage();
  return {
    rssBytes: usage.rss,
    heapUsedBytes: usage.heapUsed,
    heapTotalBytes: usage.heapTotal,
    externalBytes: usage.external,
    arrayBuffersBytes: usage.arrayBuffers,
  };
}

export function startContainerMemoryMonitor(
  component: string,
  intervalMs = 10_000,
): () => void {
  let reading = false;
  const sample = async () => {
    if (reading) return;
    reading = true;
    try {
      const metrics = await readContainerMemoryMetrics();
      containerMemoryEventMonitor.observe(component, metrics, getProcessMemoryMetrics());
    } catch (error) {
      logger.error('Failed to sample container memory metrics', {
        component,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      reading = false;
    }
  };

  void sample();
  const timer = setInterval(() => void sample(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

export async function getSystemMetrics(): Promise<SystemMetrics> {
  const currentCpuTimes = readCpuTimes();
  const cpuDelta = previousCpuTimes
    ? currentCpuTimes.total - previousCpuTimes.total
    : 0;
  const idleDelta = previousCpuTimes
    ? currentCpuTimes.idle - previousCpuTimes.idle
    : 0;
  previousCpuTimes = currentCpuTimes;

  const totalMemory = os.totalmem();
  const availableMemory = os.freemem();
  const usedMemory = totalMemory - availableMemory;

  const [filesystem, containerMemory] = await Promise.all([
    statfs(process.cwd()),
    readContainerMemoryMetrics(),
  ]);
  const processMemory = getProcessMemoryMetrics();
  containerMemoryEventMonitor.observe('backend', containerMemory, processMemory);
  const totalStorage = filesystem.bsize * filesystem.blocks;
  const availableStorage = filesystem.bsize * filesystem.bavail;
  const usedStorage = Math.max(0, totalStorage - availableStorage);

  return {
    capturedAt: new Date().toISOString(),
    operatingSystem: {
      platform: os.platform(),
      release: os.release(),
      hostname: os.hostname(),
      uptimeSeconds: os.uptime(),
    },
    cpu: {
      usagePercent: cpuDelta > 0
        ? percentUsed(cpuDelta - idleDelta, cpuDelta)
        : 0,
      cores: os.cpus().length,
    },
    memory: {
      totalBytes: totalMemory,
      usedBytes: usedMemory,
      availableBytes: availableMemory,
      usagePercent: percentUsed(usedMemory, totalMemory),
    },
    containerMemory,
    processMemory,
    storage: {
      path: process.cwd(),
      totalBytes: totalStorage,
      usedBytes: usedStorage,
      availableBytes: availableStorage,
      usagePercent: percentUsed(usedStorage, totalStorage),
    },
  };
}
