'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchSystemMetrics, SystemMetrics } from '../../services/api/admin.service';

interface MetricSample {
  capturedAt: string;
  cpu: number;
  memory: number;
  storage: number;
}

const HISTORY_LIMIT = 36;
const REFRESH_INTERVAL_MS = 5000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unitIndex = -1;
  do {
    value /= 1024;
    unitIndex += 1;
  } while (value >= 1024 && unitIndex < units.length - 1);
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

function formatDuration(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}min`;
}

function formatPlatform(platform: string): string {
  if (platform === 'win32') return 'Windows';
  if (platform === 'darwin') return 'macOS';
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

function toSample(metrics: SystemMetrics): MetricSample {
  return {
    capturedAt: metrics.capturedAt,
    cpu: metrics.cpu.usagePercent,
    memory: metrics.memory.usagePercent,
    storage: metrics.storage.usagePercent,
  };
}

function UsageChart({ label, samples, value, color }: {
  label: string;
  samples: number[];
  value: number;
  color: string;
}) {
  const width = 360;
  const height = 112;
  const padding = 8;
  const coordinates = samples.map((sample, index) => {
    const x = padding + (index / Math.max(1, samples.length - 1)) * (width - padding * 2);
    const y = padding + ((100 - Math.min(100, Math.max(0, sample))) / 100) * (height - padding * 2);
    return [x, y];
  });
  const points = coordinates.map(([x, y]) => `${x},${y}`).join(' ');
  const lastPoint = coordinates[coordinates.length - 1] ?? [width - padding, height - padding];

  return (
    <article className="system-chart-card">
      <div className="system-chart-heading">
        <h3>{label}</h3>
        <strong>{formatPercent(value)}</strong>
      </div>
      <svg className="system-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} nos últimos ${samples.length} registros`}>
        {[0, 50, 100].map((tick) => {
          const y = padding + ((100 - tick) / 100) * (height - padding * 2);
          return <line key={tick} x1={padding} x2={width - padding} y1={y} y2={y} className="system-chart-gridline" />;
        })}
        <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={lastPoint[0]} cy={lastPoint[1]} r="4" fill={color} />
      </svg>
      <div className="system-chart-axis"><span>100%</span><span>0%</span></div>
    </article>
  );
}

function ResourceCard({ title, usedBytes, availableBytes, totalBytes, usagePercent }: {
  title: string;
  usedBytes: number;
  availableBytes: number;
  totalBytes: number;
  usagePercent: number;
}) {
  return (
    <article className="system-resource-card">
      <div className="system-resource-heading">
        <h3>{title}</h3>
        <strong>{formatPercent(usagePercent)}</strong>
      </div>
      <div className="system-resource-track" role="progressbar" aria-label={`${title} usado`} aria-valuenow={Math.round(usagePercent)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${Math.min(100, Math.max(0, usagePercent))}%` }} />
      </div>
      <dl>
        <div><dt>Em uso</dt><dd>{formatBytes(usedBytes)}</dd></div>
        <div><dt>Disponível</dt><dd>{formatBytes(availableBytes)}</dd></div>
        <div><dt>Capacidade</dt><dd>{formatBytes(totalBytes)}</dd></div>
      </dl>
    </article>
  );
}

function CpuCard({ cores, usagePercent }: { cores: number; usagePercent: number }) {
  return (
    <article className="system-resource-card">
      <div className="system-resource-heading">
        <h3>CPU · {cores} núcleos</h3>
        <strong>{formatPercent(usagePercent)}</strong>
      </div>
      <div className="system-resource-track" role="progressbar" aria-label="CPU usada" aria-valuenow={Math.round(usagePercent)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${Math.min(100, Math.max(0, usagePercent))}%` }} />
      </div>
      <dl>
        <div><dt>Disponível</dt><dd>{formatPercent(Math.max(0, 100 - usagePercent))}</dd></div>
        <div><dt>Capacidade</dt><dd>{cores} núcleos</dd></div>
      </dl>
    </article>
  );
}

export default function SystemMonitor() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [history, setHistory] = useState<MetricSample[]>([]);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const refresh = useCallback(async () => {
    try {
      const currentMetrics = await fetchSystemMetrics();
      setMetrics(currentMetrics);
      setHistory((current) => [...current, toSample(currentMetrics)].slice(-HISTORY_LIMIT));
      setLastUpdated(currentMetrics.capturedAt);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Não foi possível carregar as métricas do servidor.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [refresh]);

  const chartSamples = {
    cpu: history.map((sample) => sample.cpu),
    memory: history.map((sample) => sample.memory),
    storage: history.map((sample) => sample.storage),
  };

  return (
    <section className="catalog-section system-monitor" aria-labelledby="system-monitor-title">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">INFRAESTRUTURA</p>
          <h2 id="system-monitor-title">Monitoramento do servidor</h2>
          {metrics && <p>{metrics.operatingSystem.hostname} · {formatPlatform(metrics.operatingSystem.platform)} {metrics.operatingSystem.release} · ligado há {formatDuration(metrics.operatingSystem.uptimeSeconds)}</p>}
        </div>
        <span className="system-live-status"><i aria-hidden="true" />Atualização a cada 5 s</span>
      </div>
      {error && <p className="error system-monitor-error" role="alert">{error}</p>}
      {!metrics ? (
        <p className="system-monitor-placeholder">{error ? 'As métricas não estão disponíveis.' : 'Carregando métricas do servidor...'}</p>
      ) : (
        <>
          <div className="system-resource-grid">
            <CpuCard cores={metrics.cpu.cores} usagePercent={metrics.cpu.usagePercent} />
            <ResourceCard title="Memória" usedBytes={metrics.memory.usedBytes} availableBytes={metrics.memory.availableBytes} totalBytes={metrics.memory.totalBytes} usagePercent={metrics.memory.usagePercent} />
            <ResourceCard title="Armazenamento" usedBytes={metrics.storage.usedBytes} availableBytes={metrics.storage.availableBytes} totalBytes={metrics.storage.totalBytes} usagePercent={metrics.storage.usagePercent} />
          </div>
          <div className="system-chart-grid">
            <UsageChart label="Uso de CPU" samples={chartSamples.cpu} value={metrics.cpu.usagePercent} color="#d9573d" />
            <UsageChart label="Uso de memória" samples={chartSamples.memory} value={metrics.memory.usagePercent} color="#2d807d" />
            <UsageChart label="Uso de armazenamento" samples={chartSamples.storage} value={metrics.storage.usagePercent} color="#d3a728" />
          </div>
          <p className="system-monitor-footnote">
            {metrics.storage.path && <>Armazenamento do volume da aplicação ({metrics.storage.path}). · </>}
            {lastUpdated && <>Última leitura: {new Date(lastUpdated).toLocaleTimeString('pt-BR')}</>}
            {history.length < 2 && ' A leitura de CPU será refinada na próxima atualização.'}
          </p>
        </>
      )}
    </section>
  );
}
