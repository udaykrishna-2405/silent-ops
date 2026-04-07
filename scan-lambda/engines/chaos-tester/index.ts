// scan-lambda/engines/chaos-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpGet, httpRequest } from '../../utils/http-client';

export class ChaosTesterEngine implements Engine {
  name = 'chaos_testing';
  displayName = 'Chaos & Recovery Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, scanId, projectId } = context;
    if (!targetUrl) return;

    // 1. Simulate slow payloads
    const slowPayloads = [
      Buffer.from('A'.repeat(10 * 1024 * 1024)).toString(), // 10MB body
    ];
    try {
      const res = await httpRequest(targetUrl, { method: 'POST', body: slowPayloads[0], timeoutMs: 8000, headers: { 'Content-Type': 'text/plain' } });
      if (res.status < 400) {
        yield { scanId, projectId, category: 'chaos_testing', severity: 'medium', title: 'Application Accepts Oversized Payloads', description: `${targetUrl} accepted a 10MB POST body without rejecting it. This may enable DoS via large payload attacks.`, ruleId: 'CHAOS-LARGE-PAYLOAD', url: targetUrl, httpMethod: 'POST', remediation: 'Set a maximum request body size (e.g., express: json({ limit: "1mb" }), Next.js: set bodyParser sizeLimit).', references: ['https://owasp.org/www-community/attacks/Denial_of_Service'], fingerprint: makeFingerprint([projectId, 'chaos', 'large-payload', targetUrl]), engineName: this.name };
      }
    } catch {}

    // 2. Missing circuit breaker indicators
    try {
      const start = Date.now();
      const requests = Array.from({ length: 5 }, () => httpGet(targetUrl).catch(() => null));
      await Promise.all(requests);
      // If no 503/429 after concurrent requests, note it
      const res = await httpGet(targetUrl);
      if (res.status === 200) {
        // App is resilient under basic concurrent requests — low finding
        yield { scanId, projectId, category: 'chaos_testing', severity: 'info', title: 'Concurrent Request Resilience Check Passed', description: `${targetUrl} remained available during 5 concurrent requests. Consider implementing circuit breakers for downstream dependencies.`, ruleId: 'CHAOS-CIRCUIT', url: targetUrl, remediation: 'Implement circuit breakers (Hystrix, opossum) to protect against cascading failures in dependent services.', references: ['https://martinfowler.com/bliki/CircuitBreaker.html'], fingerprint: makeFingerprint([projectId, 'chaos', 'circuit', targetUrl]), engineName: this.name };
      }
    } catch {}
  }
}
