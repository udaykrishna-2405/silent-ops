// scan-lambda/engines/dast/index.ts
// DAST Engine — Dynamic Application Security Testing
// Pure Node.js http/https, zero external dependencies

import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { httpGet, httpPost, headRequest, httpRequest } from '../../utils/http-client';

export class DASTEngine implements Engine {
  name = 'dast';
  displayName = 'DAST — Dynamic Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { targetUrl, config, scanId, projectId } = context;
    if (!targetUrl) return;

    const authHeader: Record<string, string> = config.dastAuth?.type === 'bearer'
      ? { Authorization: `Bearer ${config.dastAuth.value}` }
      : {};

    // 1. Security Headers Check
    yield* this.checkSecurityHeaders(targetUrl, scanId, projectId, authHeader);

    // 2. Cookie Security Check
    yield* this.checkCookieSecurity(targetUrl, scanId, projectId, authHeader);

    // 3. Information Disclosure (sensitive paths)
    yield* this.checkInfoDisclosure(targetUrl, scanId, projectId);

    // 4. CORS Check
    yield* this.checkCORS(targetUrl, scanId, projectId, authHeader);

    // 5. XSS (reflected)
    if (config.dastMode !== 'passive') {
      yield* this.testXSS(targetUrl, scanId, projectId, authHeader);
      yield* this.testSQLInjection(targetUrl, scanId, projectId, authHeader);
      yield* this.testSSRF(targetUrl, scanId, projectId, authHeader);
      yield* this.testOpenRedirect(targetUrl, scanId, projectId, authHeader);
    }

    // 6. Rate Limiting Check
    yield* this.checkRateLimiting(targetUrl, scanId, projectId, authHeader);

    // 7. Clickjacking
    yield* this.checkClickjacking(targetUrl, scanId, projectId, authHeader);
  }

  private async *checkSecurityHeaders(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    try {
      const res = await httpGet(url, headers);
      const hdrs = res.headers;
      const checks = [
        { header: 'content-security-policy', title: 'Missing Content-Security-Policy Header', severity: 'medium' as const, cvss: 5.3 },
        { header: 'x-frame-options', title: 'Missing X-Frame-Options Header', severity: 'medium' as const, cvss: 4.3 },
        { header: 'x-content-type-options', title: 'Missing X-Content-Type-Options Header', severity: 'low' as const, cvss: 3.1 },
        { header: 'strict-transport-security', title: 'Missing Strict-Transport-Security Header', severity: 'medium' as const, cvss: 5.9 },
        { header: 'referrer-policy', title: 'Missing Referrer-Policy Header', severity: 'low' as const, cvss: 3.1 },
      ];
      for (const { header, title, severity, cvss } of checks) {
        if (!hdrs[header]) {
          yield {
            scanId, projectId, category: 'dast', severity, title,
            description: `The HTTP response from ${url} is missing the ${header} header. This leaves users vulnerable to related attacks.`,
            ruleId: `DAST-HDR-${header.toUpperCase().replace(/-/g, '_')}`,
            url, httpMethod: 'GET',
            cvssScore: cvss,
            remediation: `Add the ${header} header to all HTTP responses. See MDN documentation for proper values.`,
            references: [`https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/${header}`],
            fingerprint: makeFingerprint([projectId, 'dast', 'header', header, url]),
            engineName: 'dast',
          };
        }
      }
    } catch {}
  }

  private async *checkCookieSecurity(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    try {
      const res = await httpGet(url, headers);
      const setCookie = res.headers['set-cookie'];
      const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
      for (const cookie of cookies) {
        const cookieName = cookie.split('=')[0];
        if (!/httponly/i.test(cookie)) {
          yield { scanId, projectId, category: 'dast', severity: 'medium', title: 'Cookie Missing HttpOnly Flag', description: `Cookie "${cookieName}" at ${url} does not have HttpOnly flag. JavaScript can access it, enabling XSS cookie theft.`, ruleId: 'DAST-COOKIE-HTTPONLY', url, fingerprint: makeFingerprint([projectId, 'dast', 'cookie-httponly', cookieName, url]), engineName: 'dast', remediation: 'Set the HttpOnly flag on all cookies: Set-Cookie: name=value; HttpOnly', references: ['https://owasp.org/www-community/HttpOnly'] };
        }
        if (!/secure/i.test(cookie) && url.startsWith('https')) {
          yield { scanId, projectId, category: 'dast', severity: 'medium', title: 'Cookie Missing Secure Flag', description: `Cookie "${cookieName}" at ${url} does not have the Secure flag.`, ruleId: 'DAST-COOKIE-SECURE', url, fingerprint: makeFingerprint([projectId, 'dast', 'cookie-secure', cookieName, url]), engineName: 'dast', remediation: 'Set the Secure flag on all cookies serving HTTPS.', references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie#secure'] };
        }
        if (!/samesite/i.test(cookie)) {
          yield { scanId, projectId, category: 'dast', severity: 'medium', title: 'Cookie Missing SameSite Attribute', description: `Cookie "${cookieName}" at ${url} has no SameSite attribute. This may enable CSRF attacks.`, ruleId: 'DAST-COOKIE-SAMESITE', url, fingerprint: makeFingerprint([projectId, 'dast', 'cookie-samesite', cookieName, url]), engineName: 'dast', remediation: 'Set SameSite=Lax or SameSite=Strict on session cookies.', references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie/SameSite'] };
        }
      }
    } catch {}
  }

  private async *checkInfoDisclosure(url: string, scanId: string, projectId: string): AsyncGenerator<Finding> {
    const SENSITIVE_PATHS = [
      '/.env', '/.git/config', '/config.json', '/.DS_Store', '/phpinfo.php',
      '/server-status', '/actuator', '/actuator/env', '/__debug__',
      '/api/swagger.json', '/api/docs', '/swagger.json', '/openapi.json',
      '/api/swagger-ui', '/.well-known/security.txt', '/wp-config.php',
      '/web.config', '/.htaccess', '/server-info', '/debug',
    ];
    const base = url.replace(/\/$/, '');
    for (const p of SENSITIVE_PATHS) {
      try {
        const res = await httpRequest(base + p, { method: 'GET', timeoutMs: 5000, followRedirects: false });
        if (res.status === 200 && res.body.length > 0) {
          yield { scanId, projectId, category: 'dast', severity: 'high', title: `Sensitive File Exposed: ${p}`, description: `The path ${base + p} returned HTTP 200 and may contain sensitive information.`, ruleId: 'DAST-INFO-DISCLOSURE', url: base + p, httpMethod: 'GET', cweIds: ['CWE-200'], cvssScore: 7.5, remediation: `Block access to ${p} in your web server configuration. Return 403 or 404 for sensitive paths.`, references: ['https://owasp.org/www-community/vulnerabilities/Information_exposure_through_query_strings_in_url'], fingerprint: makeFingerprint([projectId, 'dast', 'info-disclosure', p, base]), engineName: 'dast' };
        }
      } catch {}
    }
  }

  private async *checkCORS(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    try {
      const res = await httpGet(url, { ...headers, Origin: 'https://evil-attacker.example.com' });
      const acao = res.headers['access-control-allow-origin'];
      const acac = res.headers['access-control-allow-credentials'];
      if (acao === '*' && acac === 'true') {
        yield { scanId, projectId, category: 'dast', severity: 'critical', title: 'CORS: Wildcard Origin with Credentials Allowed', description: `${url} allows CORS from any origin (*) while also allowing credentials. This is a critical misconfiguration.`, ruleId: 'DAST-CORS-001', url, fingerprint: makeFingerprint([projectId, 'dast', 'cors-wildcard-creds', url]), engineName: 'dast', references: ['https://owasp.org/www-community/attacks/CORS_OriginHeaderScrutiny'] };
      } else if (acao === 'https://evil-attacker.example.com') {
        yield { scanId, projectId, category: 'dast', severity: 'high', title: 'CORS: Arbitrary Origin Reflected', description: `${url} reflects arbitrary Origin headers in ACAO response, allowing any site to make cross-origin requests.`, ruleId: 'DAST-CORS-002', url, fingerprint: makeFingerprint([projectId, 'dast', 'cors-reflect', url]), engineName: 'dast', references: ['https://owasp.org/www-community/attacks/CORS_OriginHeaderScrutiny'] };
      }
    } catch {}
  }

  private async *testXSS(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    const XSS_PAYLOADS = ["<script>alert('XSS')</script>", "<img src=x onerror=alert(1)>", "<svg onload=alert(1)>", '"><script>alert(1)</script>'];
    try {
      const base = new URL(url);
      for (const [param] of base.searchParams.entries()) {
        for (const payload of XSS_PAYLOADS) {
          const testUrl = new URL(url);
          testUrl.searchParams.set(param, payload);
          try {
            const res = await httpGet(testUrl.toString(), headers);
            if (res.body.includes(payload)) {
              yield { scanId, projectId, category: 'dast', severity: 'high', title: `Reflected XSS in URL Parameter: ${param}`, description: `Parameter "${param}" at ${url} reflects XSS payload unescaped in response body.`, ruleId: 'DAST-XSS-REFLECTED', url: testUrl.toString(), parameter: param, httpMethod: 'GET', cweIds: ['CWE-79'], cvssScore: 7.2, remediation: 'HTML-encode all user input before including in responses. Implement a strict Content-Security-Policy.', references: ['https://owasp.org/www-community/attacks/xss/'], fingerprint: makeFingerprint([projectId, 'dast', 'xss-reflected', param, url]), engineName: 'dast' };
            }
          } catch {}
        }
      }
    } catch {}
  }

  private async *testSQLInjection(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    const SQL_PROBES = ["'", "''", "' OR '1'='1", "1' OR 1=1--", "'; DROP TABLE test--"];
    const SQL_ERRORS = /sql syntax|mysql_fetch|ORA-\d+|SQLite3|pg_query|SQLSTATE|syntax error.*sql/i;
    try {
      const base = new URL(url);
      for (const [param] of base.searchParams.entries()) {
        for (const probe of SQL_PROBES) {
          try {
            const testUrl = new URL(url);
            testUrl.searchParams.set(param, probe);
            const start = Date.now();
            const res = await httpGet(testUrl.toString(), headers);
            const elapsed = Date.now() - start;

            if (SQL_ERRORS.test(res.body)) {
              yield { scanId, projectId, category: 'dast', severity: 'critical', title: `SQL Injection in URL Parameter: ${param}`, description: `Database error revealed when injecting SQL probe into parameter "${param}" at ${url}.`, ruleId: 'DAST-SQL-ERROR', url: testUrl.toString(), parameter: param, httpMethod: 'GET', cweIds: ['CWE-89'], cvssScore: 9.8, remediation: 'Use parameterized queries. Never construct SQL with user input concatenation.', references: ['https://owasp.org/www-community/attacks/SQL_Injection'], fingerprint: makeFingerprint([projectId, 'dast', 'sql-error', param, url]), engineName: 'dast' };
              break;
            }
          } catch {}
        }
      }
    } catch {}
  }

  private async *testSSRF(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    const URL_PARAMS = ['url', 'redirect', 'callback', 'target', 'dest', 'path', 'src', 'href', 'next', 'return', 'link'];
    const SSRF_TARGETS = ['http://127.0.0.1/', 'http://localhost/', 'http://169.254.169.254/'];
    try {
      const base = new URL(url);
      for (const [param] of base.searchParams.entries()) {
        if (!URL_PARAMS.includes(param.toLowerCase())) continue;
        for (const target of SSRF_TARGETS) {
          try {
            const testUrl = new URL(url);
            testUrl.searchParams.set(param, target);
            const res = await httpRequest(testUrl.toString(), { timeoutMs: 4000, headers });
            if (res.status === 200 && res.body.length > 100) {
              yield { scanId, projectId, category: 'dast', severity: 'high', title: `SSRF via URL Parameter: ${param}`, description: `Parameter "${param}" at ${url} appears to fetch internal URLs (${target} returned content).`, ruleId: 'DAST-SSRF', url: testUrl.toString(), parameter: param, httpMethod: 'GET', cweIds: ['CWE-918'], cvssScore: 8.6, remediation: 'Validate URLs against an allowlist. Block private IP ranges. Use a proxy with strict outbound controls.', references: ['https://owasp.org/www-community/attacks/Server_Side_Request_Forgery'], fingerprint: makeFingerprint([projectId, 'dast', 'ssrf', param, url]), engineName: 'dast' };
            }
          } catch {}
        }
      }
    } catch {}
  }

  private async *testOpenRedirect(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    const REDIRECT_PARAMS = ['redirect', 'url', 'next', 'return', 'returnUrl', 'goto', 'destination'];
    try {
      const base = new URL(url);
      for (const [param] of base.searchParams.entries()) {
        if (!REDIRECT_PARAMS.some((p) => param.toLowerCase().includes(p))) continue;
        const testUrl = new URL(url);
        testUrl.searchParams.set(param, 'https://evil-attacker.example.com');
        try {
          const res = await httpRequest(testUrl.toString(), { timeoutMs: 5000, headers, followRedirects: false });
          const location = res.headers['location'] as string;
          if (location?.includes('evil-attacker.example.com')) {
            yield { scanId, projectId, category: 'dast', severity: 'medium', title: `Open Redirect via Parameter: ${param}`, description: `Parameter "${param}" at ${url} allows redirecting users to arbitrary external sites.`, ruleId: 'DAST-OPEN-REDIRECT', url: testUrl.toString(), parameter: param, cweIds: ['CWE-601'], cvssScore: 6.1, remediation: 'Validate redirect targets against an allowlist of known safe domains.', references: ['https://owasp.org/www-community/attacks/Unvalidated_Redirects_and_Forwards_Cheat_Sheet'], fingerprint: makeFingerprint([projectId, 'dast', 'open-redirect', param, url]), engineName: 'dast' };
          }
        } catch {}
      }
    } catch {}
  }

  private async *checkRateLimiting(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    const loginUrl = url.replace(/\/$/, '') + '/api/auth';
    let got429 = false;
    const requests = Array.from({ length: 20 }, () =>
      httpPost(loginUrl, JSON.stringify({ email: 'test@test.com', password: 'wrong' }), { ...headers, 'Content-Type': 'application/json' }).catch(() => null)
    );
    try {
      const results = await Promise.all(requests);
      got429 = results.some((r) => r?.status === 429);
      if (!got429) {
        yield { scanId, projectId, category: 'dast', severity: 'medium', title: 'Missing Rate Limiting on Auth Endpoint', description: `${loginUrl} does not appear to rate limit authentication requests. 20 rapid requests returned no 429 response.`, ruleId: 'DAST-RATE-LIMIT', url: loginUrl, httpMethod: 'POST', cweIds: ['CWE-307'], cvssScore: 5.3, remediation: 'Implement rate limiting on authentication endpoints. Use exponential backoff after failed attempts.', references: ['https://owasp.org/www-community/controls/Blocking_Brute_Force_Attacks'], fingerprint: makeFingerprint([projectId, 'dast', 'rate-limit', loginUrl]), engineName: 'dast' };
      }
    } catch {}
  }

  private async *checkClickjacking(url: string, scanId: string, projectId: string, headers: Record<string, string>): AsyncGenerator<Finding> {
    try {
      const res = await httpGet(url, headers);
      const xfo = res.headers['x-frame-options'];
      const csp = res.headers['content-security-policy'] as string ?? '';
      if (!xfo && !csp.includes('frame-ancestors')) {
        yield { scanId, projectId, category: 'dast', severity: 'medium', title: 'Clickjacking Protection Missing', description: `${url} has no X-Frame-Options or CSP frame-ancestors directive. The page may be embeddable in an iframe for clickjacking attacks.`, ruleId: 'DAST-CLICKJACKING', url, httpMethod: 'GET', cweIds: ['CWE-1021'], cvssScore: 6.1, remediation: 'Add X-Frame-Options: DENY or X-Frame-Options: SAMEORIGIN. Or use CSP: frame-ancestors \'none\'.', references: ['https://owasp.org/www-community/attacks/Clickjacking'], fingerprint: makeFingerprint([projectId, 'dast', 'clickjacking', url]), engineName: 'dast' };
      }
    } catch {}
  }
}
