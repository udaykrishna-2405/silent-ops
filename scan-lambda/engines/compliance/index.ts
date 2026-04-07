// scan-lambda/engines/compliance/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';
import { httpGet } from '../../utils/http-client';

const OWASP_TOP10_CHECKS = [
  { id: 'A01', title: 'Broken Access Control', check: (c: string) => !/(requireRole|checkAuth|authenticate|authorize|withAuth|isAdmin)\s*\(/.test(c) && /(router|app)\.(get|post|put|delete)\s*\(/.test(c) && !c.includes('/public/') },
  { id: 'A02', title: 'Cryptographic Failures', check: (c: string) => /createHash\s*\(\s*['"`](?:md5|sha1)['"`]\)/.test(c) },
  { id: 'A05', title: 'Security Misconfiguration', check: (c: string) => /debug\s*=\s*true/i.test(c) || /NODE_ENV\s*=\s*development/.test(c) },
  { id: 'A09', title: 'Security Logging Failures', check: (c: string) => /(router|app)\.(post|put|delete)\s*\(/i.test(c) && !/(log|audit|winston|pino|logger)/.test(c) },
];

export class ComplianceEngine implements Engine {
  name = 'compliance_testing';
  displayName = 'Compliance Testing (OWASP/GDPR/PCI)';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, targetUrl, scanId, projectId, config } = context;
    const standards = config.complianceStandards ?? ['owasp'];
    const files = readAllFiles(scanDir, ['.ts', '.js', '.tsx', '.jsx']);

    if (standards.includes('owasp')) {
      for (const file of files) {
        for (const rule of OWASP_TOP10_CHECKS) {
          if (rule.check(file.content)) {
            yield { scanId, projectId, category: 'compliance_testing', severity: 'medium', title: `OWASP Top 10 ${rule.id}: Potential ${rule.title}`, description: `${file.path} may violate OWASP ${rule.id} — ${rule.title}.`, ruleId: `COMPLIANCE-OWASP-${rule.id}`, filePath: file.path, remediation: `Address OWASP ${rule.id} findings. Refer to the OWASP Top 10 guidance.`, references: [`https://owasp.org/Top10/A0${rule.id.slice(1)}_2021-${rule.title.replace(/ /g, '_')}/`], fingerprint: makeFingerprint([projectId, 'compliance', rule.id, file.path]), engineName: this.name };
          }
        }
      }
    }

    if (standards.includes('gdpr') && targetUrl) {
      // Check for privacy policy
      try {
        const privacyRes = await httpGet(targetUrl.replace(/\/$/, '') + '/privacy-policy');
        if (privacyRes.status === 404) {
          yield { scanId, projectId, category: 'compliance_testing', severity: 'high', title: 'GDPR: Missing Privacy Policy Page', description: 'No privacy policy page found at /privacy-policy. Under GDPR, data processors must clearly explain data collection.', ruleId: 'COMPLIANCE-GDPR-PRIVACY', url: targetUrl + '/privacy-policy', remediation: 'Create a comprehensive privacy policy page and link it from your homepage and all data collection forms.', references: ['https://gdpr.eu/privacy-notice/'], fingerprint: makeFingerprint([projectId, 'compliance', 'gdpr-privacy', targetUrl]), engineName: this.name };
        }
      } catch {}

      // Check for cookie consent
      try {
        const homeRes = await httpGet(targetUrl);
        if (!/(cookie|consent|gdpr|ccpa)/i.test(homeRes.body)) {
          yield { scanId, projectId, category: 'compliance_testing', severity: 'high', title: 'GDPR: No Cookie Consent Mechanism Detected', description: 'No cookie consent banner or GDPR notice detected on the homepage.', ruleId: 'COMPLIANCE-GDPR-COOKIE', url: targetUrl, remediation: 'Implement cookie consent using a compliant consent management platform (CookieConsent, Cookiebot, etc.).', references: ['https://gdpr.eu/cookies/'], fingerprint: makeFingerprint([projectId, 'compliance', 'gdpr-cookie', targetUrl]), engineName: this.name };
        }
      } catch {}
    }

    if (standards.includes('pci-dss')) {
      // Check for HTTPS enforcement
      if (targetUrl && !targetUrl.startsWith('https://')) {
        yield { scanId, projectId, category: 'compliance_testing', severity: 'critical', title: 'PCI DSS 4.2: Cardholder Data Transmitted Over HTTP', description: 'Target URL uses HTTP, not HTTPS. PCI DSS requirement 4.2 mandates encryption for all transmitted cardholder data.', ruleId: 'COMPLIANCE-PCI-HTTPS', url: targetUrl, cweIds: ['CWE-319'], cvssScore: 9.1, remediation: 'Enforce HTTPS with TLS 1.2+ across the entire application. Redirect all HTTP to HTTPS.', references: ['https://www.pcisecuritystandards.org/pci_security/'], fingerprint: makeFingerprint([projectId, 'compliance', 'pci-https', targetUrl]), engineName: this.name };
      }
    }
  }
}
