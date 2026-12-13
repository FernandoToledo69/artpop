'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { DependencyStatus, fetchMonitoringSnapshot, fetchSystemMetrics, MonitoringSnapshot, SystemMetrics } from '../../services/api/admin.service';
import { BinarySearchTree, CircularQueue } from '../../lib/aed/data-structures';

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

function formatLatency(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(1).replace('.', ',')} ms`;
}

function statusLabel(status: DependencyStatus): string {
  if (status === 'healthy') return 'Saudável';
  return status === 'degraded' ? 'Degradado' : 'Indisponível';
}

function statusClass(status: DependencyStatus): string {
  return `system-status-${status}`;
}

function queueLabel(name: string): string {
  const labels: Record<string, string> = {
    orders: 'Pedidos',
    notifications: 'Notificações',
    'process-images': 'Processamento de imagens',
  };
  return labels[name] ?? name;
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

function ContainerMemoryCard({ metrics }: { metrics: SystemMetrics['containerMemory'] }) {
  const currentBytes = metrics.currentBytes ?? 0;
  const limitBytes = metrics.limitBytes;
  const usagePercent = metrics.usagePercent;
  const hasLimit = limitBytes !== null && usagePercent !== null;
  const warning = metrics.usagePercent !== null && metrics.usagePercent >= 85;
  return (
    <article className="system-health-card">
      <div className="system-resource-heading">
        <h3>Memória do container</h3>
        <strong className={warning || metrics.events.oomKill > 0 ? 'system-status-unhealthy' : 'system-status-healthy'}>
          {metrics.supported ? (warning ? 'Pressão alta' : 'Monitorada') : 'Indisponível'}
        </strong>
      </div>
      {metrics.supported ? (
        <>
          {hasLimit && limitBytes !== null && usagePercent !== null && (
            <>
              <p>{formatBytes(currentBytes)} de {formatBytes(limitBytes)} usados · {formatPercent(usagePercent)}</p>
              <div className="system-resource-track" role="progressbar" aria-label="Memória do container usada" aria-valuenow={Math.round(usagePercent)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${Math.min(100, Math.max(0, usagePercent))}%` }} />
              </div>
            </>
          )}
          {!hasLimit && <p>Uso atual: {formatBytes(currentBytes)} · sem limite cgroup informado.</p>}
          <dl>
            <div><dt>Pressão alta (high)</dt><dd>{metrics.events.high}</dd></div>
            <div><dt>Eventos OOM</dt><dd>{metrics.events.oom}</dd></div>
            <div><dt>Encerramentos OOM</dt><dd>{metrics.events.oomKill}</dd></div>
            <div><dt>Limite atingido</dt><dd>{metrics.events.max}</dd></div>
          </dl>
        </>
      ) : (
        <p>{metrics.reason ?? 'O container não disponibilizou métricas cgroup v2.'}</p>
      )}
    </article>
  );
}

function ProcessMemoryCard({ metrics }: { metrics: SystemMetrics['processMemory'] }) {
  return (
    <article className="system-health-card">
      <div className="system-resource-heading">
        <h3>Processo Node.js</h3>
        <strong>{formatBytes(metrics.rssBytes)} RSS</strong>
      </div>
      <dl>
        <div><dt>Heap usado / total</dt><dd>{formatBytes(metrics.heapUsedBytes)} / {formatBytes(metrics.heapTotalBytes)}</dd></div>
        <div><dt>Memória externa</dt><dd>{formatBytes(metrics.externalBytes)}</dd></div>
        <div><dt>Buffers</dt><dd>{formatBytes(metrics.arrayBuffersBytes)}</dd></div>
      </dl>
    </article>
  );
}

export default function SystemMonitor() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [monitoring, setMonitoring] = useState<MonitoringSnapshot | null>(null);
  const [history, setHistory] = useState<MetricSample[]>([]);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const historyBuffer = useMemo(() => new CircularQueue<MetricSample>(HISTORY_LIMIT), []);
  const medianCpu = useMemo(() => {
    if (history.length === 0) return null;
    const readings = new BinarySearchTree<MetricSample, MetricSample>(
      (first, second) => first.cpu - second.cpu || first.capturedAt.localeCompare(second.capturedAt),
    );
    for (const sample of history) readings.insert(sample, sample);
    const ordered = readings.inOrder().map((entry) => entry.value.cpu);
    const middle = Math.floor(ordered.length / 2);
    return ordered.length % 2 === 0
      ? (ordered[middle - 1] + ordered[middle]) / 2
      : ordered[middle];
  }, [history]);

  const refresh = useCallback(async () => {
    try {
      const [currentMetrics, currentMonitoring] = await Promise.all([
        fetchSystemMetrics(),
        fetchMonitoringSnapshot(),
      ]);
      setMetrics(currentMetrics);
      setMonitoring(currentMonitoring);
      historyBuffer.enqueue(toSample(currentMetrics));
      setHistory(historyBuffer.toArray());
      setLastUpdated(currentMetrics.capturedAt);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Não foi possível carregar as métricas do servidor.');
    }
  }, [historyBuffer]);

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
          <section className="system-monitor-subsection" aria-label="Memória do container e do processo">
            <h3>Memória e eventos de OOM</h3>
            <div className="system-health-grid">
              <ContainerMemoryCard metrics={metrics.containerMemory} />
              <ProcessMemoryCard metrics={metrics.processMemory} />
            </div>
          </section>
          {monitoring && (
            <>
              <div className="system-health-grid">
                <article className="system-health-card">
                  <div className="system-resource-heading">
                    <h3>Disponibilidade da API</h3>
                    <strong className="system-status-healthy">
                      {monitoring.api.status === 'online' ? 'Online' : 'Offline'}
                    </strong>
                  </div>
                  <p>Estado geral: <strong className={statusClass(monitoring.api.overallStatus)}>{statusLabel(monitoring.api.overallStatus)}</strong></p>
                  <p>Processo ativo há {formatDuration(monitoring.api.uptimeSeconds)}</p>
                </article>
                <article className="system-health-card">
                  <div className="system-resource-heading">
                    <h3>Latência p95</h3>
                    <strong>{formatLatency(monitoring.api.http.p95LatencyMs)}</strong>
                  </div>
                  <p>Janela móvel de {Math.floor(monitoring.api.http.windowSeconds / 60)} min</p>
                  <p>{monitoring.api.http.totalRequests} requisições observadas</p>
                </article>
                <article className="system-health-card">
                  <div className="system-resource-heading">
                    <h3>Taxa de erros 5xx</h3>
                    <strong>{formatPercent(monitoring.api.http.errorRatePercent)}</strong>
                  </div>
                  <p>{monitoring.api.http.serverErrors} erros em {monitoring.api.http.totalRequests} requisições</p>
                  <p>Janela móvel de {Math.floor(monitoring.api.http.windowSeconds / 60)} min</p>
                </article>
              </div>
              <section className="system-monitor-subsection" aria-label="Saúde das dependências">
                <h3>Saúde das dependências</h3>
                <div className="system-dependency-grid">
                  {([
                    ['database', 'PostgreSQL'],
                    ['redis', 'Redis'],
                    ['recommendations', 'Recomendações'],
                  ] as const).map(([key, label]) => {
                    const dependency = monitoring.dependencies[key];
                    return (
                      <article className="system-health-card" key={key}>
                        <div className="system-resource-heading">
                          <h4>{label}</h4>
                          <strong className={statusClass(dependency.status)}>{statusLabel(dependency.status)}</strong>
                        </div>
                        <p>Latência: {formatLatency(dependency.latencyMs)}</p>
                      </article>
                    );
                  })}
                </div>
              </section>
              <section className="system-monitor-subsection" aria-label="Estado das filas">
                <h3>Filas assíncronas</h3>
                <div className="system-queue-grid">
                  {monitoring.queues.map((queue) => (
                    <article className="system-health-card" key={queue.name}>
                      <div className="system-resource-heading">
                        <h4>{queueLabel(queue.name)}</h4>
                        <span>{queue.transport === 'redis' ? 'Redis' : 'Memória'}</span>
                      </div>
                      <dl>
                        <div><dt>Pendentes</dt><dd>{queue.pending}</dd></div>
                        <div><dt>Enfileirados</dt><dd>{queue.enqueued}</dd></div>
                        <div><dt>Processados</dt><dd>{queue.processed}</dd></div>
                        <div><dt>Falhas</dt><dd>{queue.failed}</dd></div>
                      </dl>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
          <div className="system-chart-grid">
            <UsageChart label="Uso de CPU" samples={chartSamples.cpu} value={metrics.cpu.usagePercent} color="#d9573d" />
            <UsageChart label="Uso de memória" samples={chartSamples.memory} value={metrics.memory.usagePercent} color="#2d807d" />
            <UsageChart label="Uso de armazenamento" samples={chartSamples.storage} value={metrics.storage.usagePercent} color="#d3a728" />
          </div>
          <p className="system-monitor-footnote">
            {medianCpu !== null && <>Mediana de CPU nas últimas {history.length} leituras: {formatPercent(medianCpu)}. · </>}
            {metrics.storage.path && <>Armazenamento do volume da aplicação ({metrics.storage.path}). · </>}
            {lastUpdated && <>Última leitura: {new Date(lastUpdated).toLocaleTimeString('pt-BR')}</>}
            {history.length < 2 && ' A leitura de CPU será refinada na próxima atualização.'}
          </p>
        </>
      )}
    </section>
  );
}
