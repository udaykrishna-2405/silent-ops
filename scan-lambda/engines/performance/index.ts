// scan-lambda/engines/performance/index.ts
// Performance Testing Engine — Load, Stress, Spike, Soak, Volume, Scalability

import type { Engine, ScanContext, Finding, MetricSnapshot } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { calculateMetrics, streamMetrics } from '../../utils/metrics-calculator';
import { getSupabase } from '../../utils/supabase-client';
import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';

type PerfTestType = 'load' | 'stress' | 'spike' | 'soak' | 'volume' | 'scalability';

interface TestScenario {
  testType: PerfTestType;
  virtualUsers: number;
  rampUpSeconds: number;
  holdSeconds: number;
  rampDownSeconds?: number;
}

function buildScenario(type: PerfTestType, config: ScanContext['config']): TestScenario {
  switch (type) {
    case 'load':
      return { testType: 'load', virtualUsers: config.loadTestVirtualUsers ?? 10, rampUpSeconds: 5, holdSeconds: config.loadTestDuration ?? 30 };
    case 'stress':
      return { testType: 'stress', virtualUsers: config.stressTestMaxUsers ?? 50, rampUpSeconds: 10, holdSeconds: 30 };
    case 'spike':
      return { testType: 'spike', virtualUsers: config.spikeTestSpikeUsers ?? 100, rampUpSeconds: 2, holdSeconds: 10, rampDownSeconds: 2 };
    case 'soak':
      return { testType: 'soak', virtualUsers: config.soakTestUsers ?? 5, rampUpSeconds: 5, holdSeconds: config.soakTestDuration ?? 120 };
    case 'volume':
      return { testType: 'volume', virtualUsers: 20, rampUpSeconds: 5, holdSeconds: 60 };
    case 'scalability':
      return { testType: 'scalability', virtualUsers: 30, rampUpSeconds: 10, holdSeconds: 60 };
    default:
      return { testType: 'load', virtualUsers: 10, rampUpSeconds: 5, holdSeconds: 30 };
  }
}

async function singleRequest(url: string, timeoutMs = 10000): Promise<MetricSnapshot> {
  return new Promise((resolve) => {
    const start = Date.now();
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request({
      hostname: parsed.hostname,
      port: Number(parsed.port) || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'GET',
      timeout: timeoutMs,
    }, (res) => {
      let size = 0;
      res.on('data', (c: Buffer) => size += c.length);
      res.on('end', () => resolve({ timestamp: Date.now(), responseTime: Date.now() - start, statusCode: res.statusCode ?? 0, responseSize: size }));
      res.on('error', () => resolve({ timestamp: Date.now(), responseTime: Date.now() - start, statusCode: 0, responseSize: 0, error: 'response error' }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ timestamp: Date.now(), responseTime: timeoutMs, statusCode: 0, responseSize: 0, error: 'timeout' }); });
    req.on('error', () => resolve({ timestamp: Date.now(), responseTime: Date.now() - start, statusCode: 0, responseSize: 0, error: 'request error' }));
    req.end();
  });
}

async function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

export class PerformanceEngine implements Engine {
  name: string;
  displayName: string;
  private testType: PerfTestType;

  constructor(testType: PerfTestType) {
    this.testType = testType;
    const names: Record<PerfTestType, string> = {
      load: 'Load Testing', stress: 'Stress Testing', spike: 'Spike Testing',
      soak: 'Soak/Endurance Testing', volume: 'Volume Testing', scalability: 'Scalability Testing',
    };
    this.name = `${testType}_testing`;
    this.displayName = `Performance — ${names[testType]}`;
  }

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, config, scanId, projectId } = context;
    if (!targetUrl) return;

    const scenario = buildScenario(this.testType, config);
    const p95Threshold = config.loadTestP95Threshold ?? 2000;
    const errorThreshold = config.loadTestErrorThreshold ?? 5;
    const supabase = getSupabase();

    const allSnapshots: MetricSnapshot[] = [];
    const startTime = Date.now();
    const totalSecs = scenario.rampUpSeconds + scenario.holdSeconds + (scenario.rampDownSeconds ?? 0);

    // Run virtual users in parallel waves
    const waveCount = Math.ceil(totalSecs / 2);
    for (let wave = 0; wave < waveCount; wave++) {
      const elapsed = wave * 2;
      const vu = elapsed < scenario.rampUpSeconds
        ? Math.round((elapsed / scenario.rampUpSeconds) * scenario.virtualUsers)
        : scenario.virtualUsers;

      const waveRequests = Array.from({ length: Math.max(1, Math.floor(vu / 2)) }, () => singleRequest(targetUrl));
      const waveResults = await Promise.all(waveRequests);
      allSnapshots.push(...waveResults);

      // Stream metrics every 2s
      if (wave % 1 === 0) {
        const currentMetrics = calculateMetrics(allSnapshots, Math.max(1, elapsed));
        await streamMetrics(scanId, { virtualUsers: vu, metrics: currentMetrics, activeConnections: vu }, supabase);
      }
      await sleep(2000);
    }

    const durationSeconds = (Date.now() - startTime) / 1000;
    const metrics = calculateMetrics(allSnapshots, durationSeconds);

    // Yield findings based on thresholds
    if (metrics.p95 > p95Threshold) {
      yield {
        scanId, projectId, category: 'performance', severity: metrics.p95 > p95Threshold * 2 ? 'high' : 'medium',
        title: `P95 Response Time Exceeded Threshold (${this.testType})`,
        description: `Under ${scenario.virtualUsers} virtual users, P95 response time was ${metrics.p95}ms (threshold: ${p95Threshold}ms). P99: ${metrics.p99}ms, Avg: ${metrics.avg}ms.`,
        ruleId: `PERF-P95-${this.testType.toUpperCase()}`,
        url: targetUrl,
        remediation: 'Profile the application under load. Optimize database queries, add caching layers, and review synchronous blocking operations.',
        references: ['https://en.wikipedia.org/wiki/Apdex'],
        fingerprint: makeFingerprint([projectId, 'performance', 'p95', this.testType, targetUrl]),
        engineName: this.name,
      };
    }

    if (metrics.errorRate > errorThreshold) {
      yield {
        scanId, projectId, category: 'performance', severity: metrics.errorRate > 30 ? 'critical' : 'high',
        title: `High Error Rate Under Load (${this.testType})`,
        description: `Error rate of ${metrics.errorRate.toFixed(1)}% under ${scenario.virtualUsers} virtual users (threshold: ${errorThreshold}%). Total errors: ${metrics.errors}/${metrics.total} requests.`,
        ruleId: `PERF-ERROR-${this.testType.toUpperCase()}`,
        url: targetUrl,
        remediation: 'Implement circuit breakers and proper error handling. Review resource limits, connection pool sizes, and retry logic.',
        fingerprint: makeFingerprint([projectId, 'performance', 'error-rate', this.testType, targetUrl]),
        engineName: this.name,
      };
    }

    if (metrics.apdex < 0.7) {
      yield {
        scanId, projectId, category: 'performance', severity: 'medium',
        title: `Poor Apdex Score (${this.testType})`,
        description: `Apdex score of ${metrics.apdex} under ${scenario.virtualUsers} virtual users indicates poor user satisfaction. Throughput: ${metrics.throughput} req/s.`,
        ruleId: `PERF-APDEX-${this.testType.toUpperCase()}`,
        url: targetUrl,
        remediation: 'Focus on reducing response times for the majority of requests. Target <500ms for 95% of requests.',
        fingerprint: makeFingerprint([projectId, 'performance', 'apdex', this.testType, targetUrl]),
        engineName: this.name,
      };
    }
  }
}
