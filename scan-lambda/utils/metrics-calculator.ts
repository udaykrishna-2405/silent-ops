// scan-lambda/utils/metrics-calculator.ts
// Performance metrics aggregation — p50/p90/p95/p99, apdex, throughput

export interface MetricSnapshot {
  timestamp: number;
  responseTime: number;
  statusCode: number;
  responseSize: number;
  error?: string;
}

export interface AggregatedMetrics {
  total: number;
  successful: number;
  errors: number;
  errorRate: number;      // percentage
  avg: number;            // ms
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  throughput: number;     // req/s
  apdex: number;          // 0-1 (satisfied <500ms, tolerating <2000ms)
  totalBytes: number;
}

export function calculateMetrics(
  snapshots: MetricSnapshot[],
  durationSeconds: number
): AggregatedMetrics {
  if (!snapshots.length) {
    return {
      total: 0, successful: 0, errors: 0, errorRate: 0,
      avg: 0, p50: 0, p90: 0, p95: 0, p99: 0, min: 0, max: 0,
      throughput: 0, apdex: 0, totalBytes: 0,
    };
  }

  const times = snapshots
    .filter((s) => !s.error)
    .map((s) => s.responseTime)
    .sort((a, b) => a - b);

  const total = snapshots.length;
  const errors = snapshots.filter((s) => s.error || s.statusCode >= 500).length;
  const successful = total - errors;
  const errorRate = (errors / total) * 100;

  const percentile = (arr: number[], p: number): number => {
    if (!arr.length) return 0;
    const i = Math.ceil((p / 100) * arr.length) - 1;
    return arr[Math.max(0, i)];
  };

  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;

  // Apdex: satisfied < 500ms, tolerating < 2000ms
  const satisfied = snapshots.filter((s) => s.responseTime < 500 && !s.error).length;
  const tolerating = snapshots.filter((s) => s.responseTime >= 500 && s.responseTime < 2000 && !s.error).length;
  const apdex = (satisfied + tolerating * 0.5) / total;

  const totalBytes = snapshots.reduce((sum, s) => sum + (s.responseSize ?? 0), 0);

  return {
    total,
    successful,
    errors,
    errorRate,
    avg: Math.round(avg),
    p50: percentile(times, 50),
    p90: percentile(times, 90),
    p95: percentile(times, 95),
    p99: percentile(times, 99),
    min: times[0] ?? 0,
    max: times[times.length - 1] ?? 0,
    throughput: durationSeconds > 0 ? parseFloat((total / durationSeconds).toFixed(2)) : 0,
    apdex: parseFloat(apdex.toFixed(3)),
    totalBytes,
  };
}

/** Stream metrics to Supabase every 2 seconds */
export async function streamMetrics(
  scanId: string,
  snapshot: {
    virtualUsers: number;
    metrics: AggregatedMetrics;
    activeConnections: number;
  },
  supabase: any
): Promise<void> {
  try {
    await supabase.from('performance_metrics').insert({
      scan_id: scanId,
      virtual_users: snapshot.virtualUsers,
      requests_per_second: snapshot.metrics.throughput,
      avg_response_time: snapshot.metrics.avg,
      p50_response_time: snapshot.metrics.p50,
      p90_response_time: snapshot.metrics.p90,
      p95_response_time: snapshot.metrics.p95,
      p99_response_time: snapshot.metrics.p99,
      error_rate: snapshot.metrics.errorRate,
      active_connections: snapshot.activeConnections,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Failed to stream metrics:', err);
  }
}
