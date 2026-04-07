// scan-lambda/engines/fuzz-tester/index.ts
// Fuzz Testing Engine — sends malformed/boundary/mutated inputs to the target URL
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpRequest, httpGet } from '../../utils/http-client';

// --- Fuzz payload categories ---
const FORMAT_STRING_PAYLOADS = ['%s%s%s%s%s', '%n%n%n%n%n', '%.999999d', '%x%x%x%x%x%x%x%x'];
const BUFFER_OVERFLOW_PAYLOADS = ['A'.repeat(1024), 'A'.repeat(4096), '\x00'.repeat(500), '\xff'.repeat(256)];
const SPECIAL_CHAR_PAYLOADS = [
  '<>"\'/\\;:@#$%^&*()_+{}|[]`~',
  '../../../../etc/passwd',
  '{{7*7}}', '${7*7}', '#{7*7}', // SSTI
  '\r\n\r\nHTTP/1.1 200 OK', // HTTP response splitting
  '\u0000\u0001\u0002\u0003', // null/control chars
  '\uFFFD\uFFFE\uFFFF', // Unicode specials
];
const INTEGER_EDGE_CASES = ['-1', '0', '2147483647', '2147483648', '-2147483648', '9999999999999', 'NaN', 'Infinity', '-Infinity', '1e308'];
const BOOLEAN_EDGE_CASES = ['true', 'false', 'null', 'undefined', '[]', '{}', '[[]]'];
const JSON_INJECTION = [
  '{"__proto__":{"admin":true}}',
  '{"constructor":{"prototype":{"admin":true}}}',
  '[]'.repeat(50), // deeply nested
  `{"a":"${'x'.repeat(10000)}"}`,
];

function getPayloadSet(intensity: 'low' | 'medium' | 'high'): string[] {
  const base = [...SPECIAL_CHAR_PAYLOADS, ...INTEGER_EDGE_CASES.slice(0, 5)];
  if (intensity === 'low') return base;
  if (intensity === 'medium') return [...base, ...FORMAT_STRING_PAYLOADS, ...JSON_INJECTION];
  return [...base, ...FORMAT_STRING_PAYLOADS, ...BUFFER_OVERFLOW_PAYLOADS, ...JSON_INJECTION, ...BOOLEAN_EDGE_CASES, ...INTEGER_EDGE_CASES];
}

async function probeEndpoint(
  url: string,
  method: 'GET' | 'POST',
  payload: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<{ status: number; body: string; headers: Record<string, string | string[]>; durationMs: number }> {
  const start = Date.now();
  const res = await httpRequest(url, { method, body: method === 'POST' ? payload : undefined, headers, timeoutMs, followRedirects: false });
  return { ...res, durationMs: Date.now() - start };
}

export class FuzzTesterEngine implements Engine {
  name = 'fuzz_testing';
  displayName = 'Fuzz Testing — Boundary & Malformed Input Analysis';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, scanId, projectId, config } = context;
    if (!targetUrl) return;

    const intensity = (config.fuzzIntensity ?? 'medium') as 'low' | 'medium' | 'high';
    const payloads = getPayloadSet(intensity);
    const base = targetUrl.replace(/\/$/, '');

    const authHeader: Record<string, string> = config.dastAuth?.type === 'bearer'
      ? { Authorization: `Bearer ${config.dastAuth.value ?? ''}` }
      : {};

    // 1. URL parameter fuzzing
    try {
      const parsedUrl = new URL(targetUrl);
      for (const [param] of parsedUrl.searchParams.entries()) {
        for (const payload of payloads.slice(0, intensity === 'low' ? 5 : 15)) {
          const testUrl = new URL(targetUrl);
          testUrl.searchParams.set(param, payload);
          try {
            const result = await probeEndpoint(testUrl.toString(), 'GET', '', authHeader, 6000);

            // 500 = server error from bad input
            if (result.status === 500) {
              yield {
                scanId, projectId, category: 'fuzz_testing', severity: 'high',
                title: `Server Error Triggered via Fuzzing URL Parameter: ${param}`,
                description: `Sending payload "${payload.slice(0, 80)}" in URL parameter "${param}" caused an HTTP 500 Internal Server Error. This suggests unhandled input validation that may indicate deeper vulnerabilities (injection, memory corruption, etc.).`,
                ruleId: 'FUZZ-SERVER-ERROR-GET', url: testUrl.toString(),
                parameter: param, httpMethod: 'GET',
                cweIds: ['CWE-20'],
                remediation: 'Implement strict input validation and error handling. Never return raw stack traces. All inputs must be sanitized before processing.',
                references: ['https://owasp.org/www-community/Fuzzing'],
                fingerprint: makeFingerprint([projectId, 'fuzz', 'server-error-get', param, payload.slice(0, 40)]),
                engineName: this.name,
              };
              break; // one finding per param
            }

            // Response time spike (> 8s could indicate ReDoS or resource exhaustion)
            if (result.durationMs > 8000) {
              yield {
                scanId, projectId, category: 'fuzz_testing', severity: 'medium',
                title: `Potential ReDoS / Resource Exhaustion via Fuzzing Parameter: ${param}`,
                description: `URL parameter "${param}" caused a ${result.durationMs}ms response when sent payload "${payload.slice(0, 60)}". This may indicate a Regular Expression Denial of Service (ReDoS) or unbounded computation vulnerability.`,
                ruleId: 'FUZZ-REDOS', url: testUrl.toString(),
                parameter: param, httpMethod: 'GET',
                cweIds: ['CWE-400'],
                remediation: 'Audit all regex patterns used in request handling for catastrophic backtracking. Use linear-time regex engines or impose timeouts on regex operations.',
                references: ['https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS'],
                fingerprint: makeFingerprint([projectId, 'fuzz', 'redos', param, payload.slice(0, 40)]),
                engineName: this.name,
              };
              break;
            }
          } catch {}
        }
      }
    } catch {}

    // 2. POST body fuzzing (JSON endpoints)
    const JSON_ENDPOINTS = ['/api/login', '/api/register', '/api/auth', '/api/user', '/api/search', '/api/query'];
    for (const endpoint of JSON_ENDPOINTS) {
      for (const jsonPayload of JSON_INJECTION) {
        try {
          const result = await probeEndpoint(`${base}${endpoint}`, 'POST', jsonPayload, {
            ...authHeader,
            'Content-Type': 'application/json',
          }, 6000);

          if (result.status === 500) {
            yield {
              scanId, projectId, category: 'fuzz_testing', severity: 'high',
              title: `Server Error from JSON Injection Payload at ${endpoint}`,
              description: `Sending JSON payload "${jsonPayload.slice(0, 80)}" to ${base + endpoint} returned HTTP 500. Prototype pollution or JSON injection may be possible.`,
              ruleId: 'FUZZ-JSON-INJECTION', url: `${base}${endpoint}`,
              httpMethod: 'POST',
              cweIds: ['CWE-1321', 'CWE-77'],
              remediation: 'Use JSON schema validation. Sanitize inputs against prototype pollution. Use Object.create(null) for user-controlled key maps.',
              references: ['https://portswigger.net/web-security/prototype-pollution', 'https://owasp.org/www-community/Fuzzing'],
              fingerprint: makeFingerprint([projectId, 'fuzz', 'json-injection', endpoint, jsonPayload.slice(0, 40)]),
              engineName: this.name,
            };
            break;
          }
        } catch {}
      }
    }

    // 3. Header fuzzing (Host header injection)
    try {
      const res = await httpRequest(targetUrl, {
        method: 'GET',
        headers: { ...authHeader, Host: 'evil-attacker.example.com' },
        timeoutMs: 5000,
        followRedirects: false,
      });
      const location = (res.headers['location'] as string) ?? '';
      if (location.includes('evil-attacker.example.com')) {
        yield {
          scanId, projectId, category: 'fuzz_testing', severity: 'high',
          title: 'Host Header Injection Vulnerability',
          description: `${targetUrl} reflects a malicious Host header in the Location response header. This enables password reset poisoning and cache poisoning attacks.`,
          ruleId: 'FUZZ-HOST-HEADER', url: targetUrl, httpMethod: 'GET',
          cweIds: ['CWE-113'], cvssScore: 8.1,
          remediation: 'Validate the Host header against a whitelist of known domains. Use absolute URLs with the known domain for redirects.',
          references: ['https://portswigger.net/web-security/host-header'],
          fingerprint: makeFingerprint([projectId, 'fuzz', 'host-header', targetUrl]),
          engineName: this.name,
        };
      }
    } catch {}

    // 4. Content-Type confusion
    try {
      const res = await httpRequest(`${base}/api`, {
        method: 'POST',
        body: '{"test": 1}',
        headers: { ...authHeader, 'Content-Type': 'text/xml' },
        timeoutMs: 5000,
      });
      if (res.status === 200 && /<\?xml|<!DOCTYPE/i.test(res.body)) {
        yield {
          scanId, projectId, category: 'fuzz_testing', severity: 'medium',
          title: 'Content-Type Confusion: Server Processes XML When JSON Expected',
          description: `${base}/api processed an XML/JSON content-type confused request. This may indicate XXE (XML External Entity) vulnerability.`,
          ruleId: 'FUZZ-CONTENT-TYPE', url: `${base}/api`, httpMethod: 'POST',
          cweIds: ['CWE-611'], cvssScore: 7.5,
          remediation: 'Strictly validate Content-Type headers. Disable external entity processing in XML parsers.',
          references: ['https://owasp.org/www-community/vulnerabilities/XML_External_Entity_(XXE)_Processing'],
          fingerprint: makeFingerprint([projectId, 'fuzz', 'content-type', base]),
          engineName: this.name,
        };
      }
    } catch {}
  }
}
