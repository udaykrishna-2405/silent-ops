// scan-lambda/engines/smoke-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpGet } from '../../utils/http-client';

const CRITICAL_PATHS = ['/', '/health', '/api/health', '/status', '/api/status', '/login', '/api/auth'];

export class SmokeTesterEngine implements Engine {
  name = 'smoke_testing';
  displayName = 'Smoke & Sanity Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, scanId, projectId } = context;
    if (!targetUrl) return;
    const base = targetUrl.replace(/\/$/, '');

    for (const p of CRITICAL_PATHS) {
      try {
        const start = Date.now();
        const res = await httpGet(base + p);
        const ms = Date.now() - start;

        if (res.status >= 500) {
          yield { scanId, projectId, category: 'smoke_testing', severity: 'critical', title: `Critical Path Returns 5xx: ${p}`, description: `${base + p} returned HTTP ${res.status}. This indicates a server error on a critical path.`, ruleId: 'SMOKE-5XX', url: base + p, httpMethod: 'GET', remediation: 'Investigate server logs immediately. A 5xx on a critical path means the service is broken.', references: [], fingerprint: makeFingerprint([projectId, 'smoke', '5xx', p, base]), engineName: this.name };
        } else if (res.status === 404 && ['/health', '/api/health', '/status'].includes(p)) {
          yield { scanId, projectId, category: 'smoke_testing', severity: 'medium', title: `Health Check Endpoint Missing: ${p}`, description: `${base + p} returned 404. A health check endpoint is required for load balancers and monitoring systems.`, ruleId: 'SMOKE-HEALTH', url: base + p, httpMethod: 'GET', remediation: 'Implement a health check endpoint at /health or /api/health that returns 200 when healthy.', references: ['https://microservices.io/patterns/observability/health-check-api.html'], fingerprint: makeFingerprint([projectId, 'smoke', 'health', p, base]), engineName: this.name };
        } else if (ms > 3000 && res.status < 300) {
          yield { scanId, projectId, category: 'smoke_testing', severity: 'high', title: `Slow Critical Path Response: ${p} (${ms}ms)`, description: `${base + p} took ${ms}ms to respond. Critical paths should respond in under 1000ms.`, ruleId: 'SMOKE-SLOW', url: base + p, httpMethod: 'GET', remediation: 'Profile and optimize the route. Add caching, CDN, and connection pooling.', references: [], fingerprint: makeFingerprint([projectId, 'smoke', 'slow', p, base]), engineName: this.name };
        }
      } catch (err: any) {
        yield { scanId, projectId, category: 'smoke_testing', severity: 'critical', title: `Critical Path Unreachable: ${p}`, description: `${base + p} failed to respond: ${err.message}. The service may be down.`, ruleId: 'SMOKE-UNREACHABLE', url: base + p, httpMethod: 'GET', remediation: 'Verify the service is running and accessible. Check DNS, firewall, and SSL certificate.', references: [], fingerprint: makeFingerprint([projectId, 'smoke', 'unreachable', p, base]), engineName: this.name };
      }
    }
  }
}
