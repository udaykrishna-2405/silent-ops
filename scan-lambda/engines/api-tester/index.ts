// scan-lambda/engines/api-tester/index.ts
// API Testing Engine — Tests REST/GraphQL endpoints for security and correctness

import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpGet, httpPost, httpRequest } from '../../utils/http-client';
import { readAllFiles } from '../../utils/file-reader';

interface ApiEndpoint {
  method: string;
  path: string;
  fullUrl: string;
}

function discoverEndpoints(scanDir: string, baseUrl: string): ApiEndpoint[] {
  const endpoints: ApiEndpoint[] = [];
  const files = readAllFiles(scanDir, ['.ts', '.js']);
  const ROUTE_PATTERNS = [
    /(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/gi,
    /(?:path|route)\s*:\s*['"`]([^'"`]+)['"`][^}]*method\s*:\s*['"`](GET|POST|PUT|DELETE|PATCH)['"`]/gi,
  ];
  for (const file of files) {
    for (const pattern of ROUTE_PATTERNS) {
      pattern.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = pattern.exec(file.content)) !== null) {
        const method = (m[1] ?? m[2] ?? 'GET').toUpperCase();
        const routePath = m[2] ?? m[1] ?? '/';
        const cleanPath = routePath.replace(/:[^/]+/g, 'test').replace(/\{[^}]+\}/g, 'test');
        endpoints.push({ method, path: routePath, fullUrl: baseUrl.replace(/\/$/, '') + cleanPath });
      }
    }
  }
  return endpoints.slice(0, 50);
}

export class APITesterEngine implements Engine {
  name = 'api_testing';
  displayName = 'API Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, config, scanDir, scanId, projectId } = context;
    if (!targetUrl) return;

    const endpoints = discoverEndpoints(scanDir, targetUrl);

    // Test authentication
    for (const ep of endpoints.slice(0, 20)) {
      // 1. Unauthorized access
      try {
        const res = await httpRequest(ep.fullUrl, { method: ep.method, timeoutMs: 5000 });
        if (res.status === 200 && ep.path.includes('admin')) {
          yield { scanId, projectId, category: 'api_testing', severity: 'critical', title: `Admin Endpoint Accessible Without Auth: ${ep.path}`, description: `${ep.method} ${ep.fullUrl} returned 200 without authentication headers.`, ruleId: 'API-AUTH-001', url: ep.fullUrl, httpMethod: ep.method, cweIds: ['CWE-306'], cvssScore: 9.8, remediation: 'Protect admin endpoints with authentication and authorization checks.', references: ['https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/'], fingerprint: makeFingerprint([projectId, 'api', 'admin-unauth', ep.path, targetUrl]), engineName: this.name };
        }
      } catch {}

      // 2. HTTP Method Not Restricted
      try {
        const trace = await httpRequest(ep.fullUrl, { method: 'TRACE', timeoutMs: 3000 });
        if (trace.status === 200) {
          yield { scanId, projectId, category: 'api_testing', severity: 'low', title: 'HTTP TRACE Method Enabled', description: `${ep.fullUrl} responds to TRACE requests, which may expose headers and enable XST attacks.`, ruleId: 'API-TRACE-001', url: ep.fullUrl, httpMethod: 'TRACE', cweIds: ['CWE-16'], cvssScore: 3.1, remediation: 'Disable TRACE and other dangerous HTTP methods in your web server configuration.', references: ['https://owasp.org/www-community/attacks/Cross_Site_Tracing'], fingerprint: makeFingerprint([projectId, 'api', 'trace', ep.path, targetUrl]), engineName: this.name };
        }
      } catch {}
    }

    // 3. GraphQL introspection
    if (targetUrl) {
      const gqlUrl = targetUrl.replace(/\/$/, '') + '/graphql';
      try {
        const res = await httpPost(gqlUrl, JSON.stringify({ query: '{ __schema { types { name } } }' }), { 'Content-Type': 'application/json' });
        if (res.status === 200 && res.body.includes('__schema')) {
          yield { scanId, projectId, category: 'api_testing', severity: 'medium', title: 'GraphQL Introspection Enabled in Production', description: `${gqlUrl} exposes full schema via introspection. Attackers can enumerate all queries, mutations, and types.`, ruleId: 'API-GQL-INTROSPECTION', url: gqlUrl, httpMethod: 'POST', cweIds: ['CWE-200'], cvssScore: 5.3, remediation: 'Disable GraphQL introspection in production. Use a schema registry or Apollo Studio instead.', references: ['https://owasp.org/www-project-api-security/'], fingerprint: makeFingerprint([projectId, 'api', 'graphql-introspection', targetUrl]), engineName: this.name };
        }
      } catch {}
    }

    // 4. Verbose error messages
    try {
      const res = await httpPost(targetUrl, '{"invalid json', { 'Content-Type': 'application/json' });
      if (/stack trace|at Object\.|\.js:\d+:\d+|SyntaxError|TypeError|at Process\./i.test(res.body)) {
        yield { scanId, projectId, category: 'api_testing', severity: 'medium', title: 'Verbose Error Messages Exposed', description: `${targetUrl} returns stack traces or internal error details to clients.`, ruleId: 'API-VERBOSE-ERROR', url: targetUrl, httpMethod: 'POST', cweIds: ['CWE-209'], cvssScore: 5.3, remediation: 'Catch all exceptions. Return generic error messages to clients. Log stack traces server-side only.', references: ['https://cwe.mitre.org/data/definitions/209.html'], fingerprint: makeFingerprint([projectId, 'api', 'verbose-error', targetUrl]), engineName: this.name };
      }
    } catch {}
  }
}
