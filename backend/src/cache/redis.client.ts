import net from 'node:net';
import { cacheConfig } from '../config/cache';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  backend: 'memory' | 'redis';
  hits: number;
  misses: number;
  size: number;
}

export interface SharedStoreClient {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  rpush(key: string, value: string): Promise<void>;
  lpop(key: string): Promise<string | null>;
  llen(key: string): Promise<number>;
  incrementCounter(key: string): Promise<void>;
  getCounter(key: string): Promise<number>;
  ping(): Promise<boolean>;
  clear(): Promise<void>;
  getStats(): CacheStats;
}

export function encodeRespCommand(args: string[]): string {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const byteLength = Buffer.byteLength(arg, 'utf8');
    parts.push(`$${byteLength}\r\n${arg}\r\n`);
  }
  return parts.join('');
}

export function parseRespReply(buffer: Buffer, offset = 0): { value: unknown; nextOffset: number } | null {
  if (offset >= buffer.length) return null;
  const prefix = String.fromCharCode(buffer[offset]);
  const lineEnd = buffer.indexOf('\r\n', offset);
  if (lineEnd === -1) return null;
  const line = buffer.toString('utf8', offset + 1, lineEnd);

  if (prefix === '+' || prefix === '-') {
    if (prefix === '-') throw new Error(line);
    return { value: line, nextOffset: lineEnd + 2 };
  }

  if (prefix === ':') {
    return { value: Number(line), nextOffset: lineEnd + 2 };
  }

  if (prefix === '$') {
    const length = Number(line);
    if (length === -1) return { value: null, nextOffset: lineEnd + 2 };
    const start = lineEnd + 2;
    const end = start + length;
    if (buffer.length < end + 2) return null;
    return { value: buffer.toString('utf8', start, end), nextOffset: end + 2 };
  }

  if (prefix === '*') {
    const count = Number(line);
    if (count === -1) return { value: null, nextOffset: lineEnd + 2 };
    const items: unknown[] = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i += 1) {
      const parsed = parseRespReply(buffer, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor = parsed.nextOffset;
    }
    return { value: items, nextOffset: cursor };
  }

  throw new Error(`Unexpected RESP prefix: ${prefix}`);
}

export class MemoryCacheClient implements SharedStoreClient {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly lists = new Map<string, string[]>();
  private readonly counters = new Map<string, number>();
  private hits = 0;
  private misses = 0;

  async get<T>(key: string): Promise<T | null> {
    if (!cacheConfig.enabled) return null;
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    if (!cacheConfig.enabled || ttlMs <= 0) return;
    if (this.store.size >= cacheConfig.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  async rpush(key: string, value: string): Promise<void> {
    const list = this.lists.get(key) ?? [];
    list.push(value);
    this.lists.set(key, list);
  }

  async lpop(key: string): Promise<string | null> {
    const list = this.lists.get(key);
    if (!list || list.length === 0) return null;
    return list.shift() ?? null;
  }

  async llen(key: string): Promise<number> {
    return this.lists.get(key)?.length ?? 0;
  }

  async incrementCounter(key: string): Promise<void> {
    this.counters.set(key, (this.counters.get(key) ?? 0) + 1);
  }

  async getCounter(key: string): Promise<number> {
    return this.counters.get(key) ?? 0;
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async clear(): Promise<void> {
    this.store.clear();
    this.lists.clear();
    this.counters.clear();
  }

  getStats(): CacheStats {
    return { backend: 'memory', hits: this.hits, misses: this.misses, size: this.store.size };
  }
}

export class RedisRespClient implements SharedStoreClient {
  private readonly fallback = new MemoryCacheClient();
  private hits = 0;
  private misses = 0;
  private readonly host: string;
  private readonly port: number;
  private readonly password?: string;

  constructor(redisUrl: string) {
    const parsed = new URL(redisUrl);
    this.host = parsed.hostname || '127.0.0.1';
    this.port = Number(parsed.port || 6379);
    this.password = parsed.password ? decodeURIComponent(parsed.password) : undefined;
  }

  private sendCommand(args: string[]): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      let buffer = Buffer.alloc(0);
      let settled = false;
      const commands = this.password ? [['AUTH', this.password], args] : [args];
      let expectedReplies = commands.length;

      const finish = (err: Error | null, result?: unknown) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) reject(err);
        else resolve(result);
      };

      socket.setTimeout(2000, () => finish(new Error('Redis command timeout')));
      socket.once('error', (err) => finish(err));
      socket.once('connect', () => {
        for (const cmd of commands) {
          socket.write(encodeRespCommand(cmd));
        }
      });

      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        try {
          while (expectedReplies > 0) {
            const parsed = parseRespReply(buffer, 0);
            if (!parsed) break;
            buffer = buffer.subarray(parsed.nextOffset);
            expectedReplies -= 1;
            if (expectedReplies === 0) {
              finish(null, parsed.value);
              return;
            }
          }
        } catch (err) {
          finish(err instanceof Error ? err : new Error(String(err)));
        }
      });
    });
  }

  async get<T>(key: string): Promise<T | null> {
    if (!cacheConfig.enabled) return null;
    try {
      const raw = await this.sendCommand(['GET', key]);
      if (typeof raw !== 'string') {
        this.misses += 1;
        return null;
      }
      this.hits += 1;
      return JSON.parse(raw) as T;
    } catch {
      return this.fallback.get<T>(key);
    }
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    if (!cacheConfig.enabled || ttlMs <= 0) return;
    try {
      await this.sendCommand(['SET', key, JSON.stringify(value), 'PX', String(Math.round(ttlMs))]);
    } catch {
      await this.fallback.set(key, value, ttlMs);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.sendCommand(['DEL', key]);
    } catch {
      await this.fallback.del(key);
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    try {
      const keys = await this.sendCommand(['KEYS', `${prefix}*`]);
      if (Array.isArray(keys) && keys.length > 0) {
        await this.sendCommand(['DEL', ...keys.map(String)]);
      }
    } catch {
      await this.fallback.delByPrefix(prefix);
    }
  }

  async rpush(key: string, value: string): Promise<void> {
    try {
      await this.sendCommand(['RPUSH', key, value]);
    } catch {
      await this.fallback.rpush(key, value);
    }
  }

  async lpop(key: string): Promise<string | null> {
    try {
      const raw = await this.sendCommand(['LPOP', key]);
      return typeof raw === 'string' ? raw : null;
    } catch {
      return this.fallback.lpop(key);
    }
  }

  async llen(key: string): Promise<number> {
    try {
      const len = await this.sendCommand(['LLEN', key]);
      return typeof len === 'number' ? len : 0;
    } catch {
      return this.fallback.llen(key);
    }
  }

  async incrementCounter(key: string): Promise<void> {
    try {
      await this.sendCommand(['INCR', key]);
    } catch {
      await this.fallback.incrementCounter(key);
    }
  }

  async getCounter(key: string): Promise<number> {
    try {
      const value = await this.sendCommand(['GET', key]);
      return value === null ? 0 : Number(value);
    } catch {
      return this.fallback.getCounter(key);
    }
  }

  async ping(): Promise<boolean> {
    try {
      const reply = await this.sendCommand(['PING']);
      return reply === 'PONG';
    } catch {
      return false;
    }
  }

  async clear(): Promise<void> {
    await this.fallback.clear();
  }

  getStats(): CacheStats {
    return {
      backend: 'redis',
      hits: this.hits,
      misses: this.misses,
      size: -1,
    };
  }
}

export const cacheClient: SharedStoreClient = cacheConfig.redisUrl
  ? new RedisRespClient(cacheConfig.redisUrl)
  : new MemoryCacheClient();
