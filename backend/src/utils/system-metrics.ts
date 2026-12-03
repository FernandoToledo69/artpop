import { statfs } from 'node:fs/promises';
import os from 'node:os';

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

  const filesystem = await statfs(process.cwd());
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
    storage: {
      path: process.cwd(),
      totalBytes: totalStorage,
      usedBytes: usedStorage,
      availableBytes: availableStorage,
      usagePercent: percentUsed(usedStorage, totalStorage),
    },
  };
}
