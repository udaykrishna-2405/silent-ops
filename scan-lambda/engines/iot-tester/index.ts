// scan-lambda/engines/iot-tester/index.ts
// IoT Security Testing Engine — detects IoT-specific security weaknesses in code and running services
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';
import { httpGet, httpRequest } from '../../utils/http-client';

export class IoTTesterEngine implements Engine {
  name = 'iot_testing';
  displayName = 'IoT Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, targetUrl, scanId, projectId } = context;

    // --- Static analysis checks ---
    const allFiles = readAllFiles(scanDir, ['.ts', '.js', '.py', '.c', '.cpp', '.h']);

    // 1. Hardcoded default credentials
    const WEAK_CRED_PATTERNS = [
      /password\s*[:=]\s*['"](?:admin|password|1234|default|root|guest|123456|test|pass)['"]]/i,
      /username\s*[:=]\s*['"](?:admin|root|default|user|guest)['"]]/i,
      /secret\s*[:=]\s*['"](?:secret|changeme|default|admin)['"]]/i,
    ];
    for (const file of allFiles) {
      for (const pattern of WEAK_CRED_PATTERNS) {
        if (pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'iot_testing', severity: 'critical',
            title: 'Hardcoded Default Credentials Detected',
            description: `${file.path} appears to contain hardcoded default credentials. IoT devices with default credentials are trivially compromised (OWASP IoT Top 10 #1).`,
            ruleId: 'IOT-DEFAULT-CREDS', filePath: file.path,
            cweIds: ['CWE-798'], cvssScore: 9.8,
            remediation: 'Force credential change on first boot. Never hardcode credentials. Use environment variables or a secrets manager.',
            references: ['https://owasp.org/www-project-internet-of-things/', 'https://cwe.mitre.org/data/definitions/798.html'],
            fingerprint: makeFingerprint([projectId, 'iot', 'default-creds', file.path]),
            engineName: this.name,
          };
          break; // one finding per file
        }
      }
    }

    // 2. Telnet usage
    for (const file of allFiles) {
      if (/\btelnet\b/i.test(file.content) || /port\s*[:=]\s*23\b/.test(file.content)) {
        yield {
          scanId, projectId, category: 'iot_testing', severity: 'high',
          title: 'Insecure Protocol: Telnet Usage Detected',
          description: `${file.path} references Telnet (port 23), which transmits data in cleartext. IoT devices must never use unencrypted remote access protocols.`,
          ruleId: 'IOT-TELNET', filePath: file.path,
          cweIds: ['CWE-319'], cvssScore: 8.1,
          remediation: 'Replace Telnet with SSH (port 22). Disable Telnet port completely in device firmware.',
          references: ['https://www.cisa.gov/news-events/cybersecurity-advisories/aa20-049a'],
          fingerprint: makeFingerprint([projectId, 'iot', 'telnet', file.path]),
          engineName: this.name,
        };
      }
    }

    // 3. Weak MQTT security (no TLS, no auth)
    for (const file of allFiles) {
      if (/mqtt/i.test(file.content)) {
        if (!/(tls|ssl|mqtts|8883|clientId.*auth|username.*password)/i.test(file.content)) {
          yield {
            scanId, projectId, category: 'iot_testing', severity: 'high',
            title: 'MQTT Connection Without TLS/Authentication',
            description: `${file.path} appears to establish an MQTT connection without TLS or authentication. Unauthenticated MQTT allows any device on the network to subscribe to and publish messages.`,
            ruleId: 'IOT-MQTT-NOAUTH', filePath: file.path,
            cweIds: ['CWE-306'], cvssScore: 7.5,
            remediation: 'Use port 8883 with TLS. Configure MQTT broker to require username/password or client certificates.',
            references: ['https://mqtt.org/mqtt-specification/'],
            fingerprint: makeFingerprint([projectId, 'iot', 'mqtt-noauth', file.path]),
            engineName: this.name,
          };
        }
      }
    }

    // 4. Disabled certificate verification
    for (const file of allFiles) {
      if (/rejectUnauthorized\s*:\s*false|verify\s*=\s*False|CURLOPT_SSL_VERIFYPEER.*0/i.test(file.content)) {
        yield {
          scanId, projectId, category: 'iot_testing', severity: 'critical',
          title: 'SSL/TLS Certificate Verification Disabled',
          description: `${file.path} disables SSL/TLS certificate verification. This makes all TLS connections in the application vulnerable to man-in-the-middle attacks.`,
          ruleId: 'IOT-TLS-NOVERIFY', filePath: file.path,
          cweIds: ['CWE-295'], cvssScore: 9.1,
          remediation: 'Remove rejectUnauthorized: false. Pin expected certificates or use a trusted CA bundle.',
          references: ['https://owasp.org/www-community/attacks/Man-in-the-middle_attack'],
          fingerprint: makeFingerprint([projectId, 'iot', 'tls-noverify', file.path]),
          engineName: this.name,
        };
      }
    }

    // --- Runtime checks (if targetUrl is set) ---
    if (!targetUrl) return;

    // 5. Check for exposed IoT management interfaces
    const IOT_MGMT_PATHS = [
      '/admin', '/management', '/config', '/setup', '/cgi-bin/admin',
      '/cgi-bin/luci', '/Info.live.htm', '/status.html', '/genie_helper.html',
    ];
    const base = targetUrl.replace(/\/$/, '');
    for (const p of IOT_MGMT_PATHS) {
      try {
        const res = await httpRequest(base + p, { method: 'GET', timeoutMs: 5000, followRedirects: false });
        if (res.status === 200) {
          yield {
            scanId, projectId, category: 'iot_testing', severity: 'high',
            title: `Exposed IoT Management Interface: ${p}`,
            description: `The path ${base + p} returned HTTP 200. IoT management interfaces should never be exposed to untrusted networks.`,
            ruleId: 'IOT-MGMT-EXPOSED', url: base + p, httpMethod: 'GET',
            cweIds: ['CWE-284'],
            remediation: 'Restrict management interfaces to local network or VPN. Apply authentication and rate limiting.',
            references: ['https://owasp.org/www-project-internet-of-things/'],
            fingerprint: makeFingerprint([projectId, 'iot', 'mgmt-exposed', p, base]),
            engineName: this.name,
          };
        }
      } catch {}
    }

    // 6. Check for common IoT web framework fingerprints in response headers
    try {
      const res = await httpGet(targetUrl);
      const server = res.headers['server'] as string ?? '';
      const iotFrameworks = ['uhttpd', 'mini_httpd', 'GoAhead', 'Boa/', 'thttpd', 'RomPager'];
      for (const fw of iotFrameworks) {
        if (server.includes(fw)) {
          yield {
            scanId, projectId, category: 'iot_testing', severity: 'medium',
            title: `IoT Web Server Fingerprinted: ${fw}`,
            description: `The Server header reveals the web server is "${server}", a common IoT/embedded HTTP server. This enables targeted CVE searches by attackers.`,
            ruleId: 'IOT-SERVER-FINGERPRINT', url: targetUrl,
            remediation: 'Remove or obscure the Server header. Apply all available firmware patches for this server.',
            references: ['https://www.cvedetails.com/'],
            fingerprint: makeFingerprint([projectId, 'iot', 'server-fp', fw, targetUrl]),
            engineName: this.name,
          };
        }
      }
    } catch {}
  }
}
