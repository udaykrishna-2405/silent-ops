// scan-lambda/engines/e2e-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpGet, httpPost } from '../../utils/http-client';

export class E2ETesterEngine implements Engine {
  name = 'e2e_testing';
  displayName = 'E2E Flow Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, scanId, projectId } = context;
    if (!targetUrl) return;
    const base = targetUrl.replace(/\/$/, '');

    // Test common user flows using HTTP
    const flows = [
      { name: 'Registration Flow', steps: [
        { method: 'GET', path: '/register', desc: 'Registration page loads' },
        { method: 'POST', path: '/api/auth/register', desc: 'Registration form submission', body: JSON.stringify({ email: `test+${Date.now()}@example.com`, password: 'TestPassword123!' }) },
      ]},
      { name: 'Login Flow', steps: [
        { method: 'GET', path: '/login', desc: 'Login page loads' },
        { method: 'POST', path: '/api/auth/login', desc: 'Login form submission', body: JSON.stringify({ email: 'test@example.com', password: 'wrongpassword' }) },
      ]},
      { name: 'Password Reset Flow', steps: [
        { method: 'GET', path: '/forgot-password', desc: 'Forgot password page loads' },
        { method: 'POST', path: '/api/auth/forgot-password', desc: 'Request password reset', body: JSON.stringify({ email: 'test@example.com' }) },
      ]},
    ];

    for (const flow of flows) {
      let flowBroken = false;
      for (const step of flow.steps) {
        try {
          const url = base + step.path;
          const res = step.method === 'POST'
            ? await httpPost(url, step.body ?? '{}', { 'Content-Type': 'application/json' })
            : await httpGet(url);

          if (res.status >= 500) {
            yield { scanId, projectId, category: 'e2e_testing', severity: 'critical', title: `E2E Flow Broken — ${flow.name}: ${step.desc}`, description: `Step "${step.desc}" (${step.method} ${url}) returned HTTP ${res.status}. Flow: ${flow.name}`, ruleId: 'E2E-FLOW-FAIL', url, httpMethod: step.method, remediation: 'Fix the server error. Check logs and ensure the endpoint handles edge cases gracefully.', references: [], fingerprint: makeFingerprint([projectId, 'e2e', flow.name, step.path]), engineName: this.name };
            flowBroken = true;
            break;
          }
          if (res.status === 404 && step.method === 'GET') {
            yield { scanId, projectId, category: 'e2e_testing', severity: 'high', title: `E2E Flow — Missing Page: ${step.path}`, description: `Page at ${url} returned 404. The ${flow.name} flow may be broken.`, ruleId: 'E2E-404', url, httpMethod: step.method, remediation: 'Ensure all routes in the user flow are implemented.', references: [], fingerprint: makeFingerprint([projectId, 'e2e', '404', step.path]), engineName: this.name };
          }
        } catch (err: any) {
          yield { scanId, projectId, category: 'e2e_testing', severity: 'critical', title: `E2E Flow — Step Unreachable: ${step.path}`, description: `${step.method} ${base + step.path} failed: ${err.message}`, ruleId: 'E2E-UNREACHABLE', url: base + step.path, httpMethod: step.method, remediation: 'Verify the endpoint is deployed and accessible.', references: [], fingerprint: makeFingerprint([projectId, 'e2e', 'unreachable', step.path]), engineName: this.name };
          flowBroken = true;
          break;
        }
      }
    }
  }
}
