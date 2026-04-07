// scan-lambda/engines/mobile-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class MobileTesterEngine implements Engine {
  name = 'mobile_testing';
  displayName = 'Mobile Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const files = readAllFiles(scanDir, ['.ts', '.tsx', '.js', '.jsx', '.swift', '.kt', '.dart']);

    for (const file of files) {
      const c = file.content;

      // Insecure storage of sensitive data
      if (/(?:AsyncStorage|localStorage|sessionStorage)\s*\.\s*setItem\s*\([^,)]*(?:token|password|secret|key|auth)/gi.test(c)) {
        const l = 1;
        yield { scanId, projectId, category: 'mobile_testing', severity: 'high', title: 'Sensitive Data Stored in Insecure Storage', description: `${file.path}: Sensitive data (token/password/key) stored in AsyncStorage or localStorage which is not encrypted.`, ruleId: 'MOBILE-STORAGE-001', filePath: file.path, cweIds: ['CWE-312'], cvssScore: 7.5, remediation: 'Use secure storage solutions: iOS Keychain, Android Keystore, or react-native-keychain.', references: ['https://owasp.org/www-project-mobile-top-10/2016-risks/m2-insecure-data-storage'], fingerprint: makeFingerprint([projectId, 'mobile', 'insecure-storage', file.path]), engineName: this.name };
      }

      // Hardcoded API endpoints pointing to HTTP
      const httpEndpoints = /fetch\s*\(\s*['"`]http:\/\//gi;
      let m: RegExpExecArray | null;
      httpEndpoints.lastIndex = 0;
      while ((m = httpEndpoints.exec(c)) !== null) {
        const l = c.slice(0, m.index).split('\n').length;
        yield { scanId, projectId, category: 'mobile_testing', severity: 'high', title: 'Insecure HTTP API Call (Non-HTTPS)', description: `${file.path}:${l}: Mobile app calls API over HTTP, exposing traffic to MitM attacks.`, ruleId: 'MOBILE-HTTP-001', filePath: file.path, lineStart: l, cweIds: ['CWE-319'], cvssScore: 7.4, remediation: 'Use HTTPS for all API calls. Enable certificate pinning for critical endpoints.', references: ['https://owasp.org/www-project-mobile-top-10/2016-risks/m3-insecure-communication'], fingerprint: makeFingerprint([projectId, 'mobile', 'http-api', file.path, String(l)]), engineName: this.name };
      }

      // Disabled certificate validation
      if (/(?:rejectUnauthorized|ssl_verify|validatesCertificateChain)\s*:\s*false/gi.test(c)) {
        yield { scanId, projectId, category: 'mobile_testing', severity: 'critical', title: 'SSL Certificate Validation Disabled', description: `${file.path}: SSL certificate validation is disabled, enabling MitM attacks.`, ruleId: 'MOBILE-SSL-001', filePath: file.path, cweIds: ['CWE-295'], cvssScore: 9.1, remediation: 'Never disable SSL certificate validation. Fix certificate issues instead.', references: ['https://owasp.org/www-project-mobile-top-10/2016-risks/m3-insecure-communication'], fingerprint: makeFingerprint([projectId, 'mobile', 'ssl-disabled', file.path]), engineName: this.name };
      }
    }
  }
}
