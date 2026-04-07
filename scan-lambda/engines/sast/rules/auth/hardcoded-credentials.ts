// scan-lambda/engines/sast/rules/auth/hardcoded-credentials.ts
import type { RuleResult } from '../../index';
import { isHighEntropy } from '../../../../utils/entropy';

const CRED_VAR_NAMES = /(?:password|passwd|secret|apikey|api[_-]key|token|auth[_-]token|private[_-]key|secret[_-]key|client[_-]secret|access[_-]key|encryption[_-]key)/i;
const STRING_ASSIGN = /(?:const|let|var|=)\s+\w*(?:password|passwd|secret|apikey|api[_-]?key|token|private[_-]?key)\w*\s*=\s*['"`]([^'"`]{8,})['"`]/gi;
const CONNECTION_STRING = /(?:mongodb|postgres|mysql|redis):\/\/[^:]+:[^@]+@/gi;
const INLINE_API_KEY = /(?:Authorization|api[-_]?key|x-api-key)\s*:\s*['"`]([A-Za-z0-9+/=_-]{16,})['"`]/gi;

export function detectHardcodedCredentials(f: string, c: string, ext: string): RuleResult[] {
  if (['.md', '.lock', '.png', '.jpg', '.woff'].includes(ext)) return [];
  const r: RuleResult[] = [];
  const isTestFile = f.includes('/test') || f.includes('/spec') || f.includes('/__test') || f.includes('.test.') || f.includes('.spec.');

  const check = (re: RegExp, title: string, severity: 'critical' | 'high') => {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(c)) !== null) {
      const value = m[1] ?? m[0];
      // Skip placeholders
      if (/your[_-]?key|change[_-]?me|xxxx|example|test|dummy|placeholder|insert|here|${/i.test(value)) continue;
      if (isTestFile && /test[_-]?secret|dummy|fake/i.test(value)) continue;
      // Check entropy for generic strings
      if (title.includes('Generic') && !isHighEntropy(value, 3.5)) continue;
      const l = c.slice(0, m.index).split('\n').length;
      const masked = value.length > 8 ? value.slice(0, 4) + '****' + value.slice(-4) : '****';
      r.push({ title, description: `Hardcoded credential detected at ${f}:${l}. Value: ${masked}`, severity, ruleId: 'SAST-CRED-001', cweIds: ['CWE-798'], cvssScore: severity === 'critical' ? 9.0 : 7.5, lineStart: l, remediation: 'Move credentials to environment variables. Use a secrets manager (AWS Secrets Manager, HashiCorp Vault). Never commit secrets to source control. Add .env to .gitignore.', references: ['https://cwe.mitre.org/data/definitions/798.html', 'https://owasp.org/www-community/vulnerabilities/Use_of_hard-coded_credentials'] });
      if (r.length >= 20) return;
    }
  };

  check(STRING_ASSIGN, 'Hardcoded Credential in Variable', 'critical');
  check(CONNECTION_STRING, 'Credentials in Connection String', 'critical');
  check(INLINE_API_KEY, 'Hardcoded API Key in Header', 'high');

  return r;
}
