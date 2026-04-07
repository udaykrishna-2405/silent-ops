// scan-lambda/engines/secrets/index.ts
// Secret Scanner — finds exposed credentials, tokens, API keys

import * as path from 'path';
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { isHighEntropy } from '../../utils/entropy';
import { readAllFiles } from '../../utils/file-reader';

const SKIP_PATHS = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage'];
const SKIP_EXTENSIONS = ['.min.js', '.min.css', '.lock', '.png', '.jpg', '.woff', '.woff2', '.ttf', '.map'];
const TEST_PATH_PATTERNS = ['/test', '/spec', '/__test', '.test.', '.spec.', '/mock', '/fixture'];
const FALSE_POSITIVE_VALUES = /your[_-]?(?:key|secret|token|api)|change[_-]?me|xxxx+|example|test[_-]?key|dummy|placeholder|insert|<.*>|\$\{|REPLACE|TODO/i;

interface SecretPattern {
  name: string;
  pattern: RegExp;
  severity: 'critical' | 'high';
  remediation: string;
}

const PATTERNS: SecretPattern[] = [
  { name: 'AWS Access Key', pattern: /AKIA[0-9A-Z]{16}/g, severity: 'critical', remediation: 'Revoke this AWS key immediately at console.aws.amazon.com/iam. Use IAM roles instead of access keys.' },
  { name: 'GitHub Token (Legacy)', pattern: /gh[pousr]_[A-Za-z0-9_]{36,255}/g, severity: 'critical', remediation: 'Revoke at github.com/settings/tokens. Use short-lived tokens with minimal scopes.' },
  { name: 'GitHub PAT (Fine-Grained)', pattern: /github_pat_[A-Za-z0-9_]{82}/g, severity: 'critical', remediation: 'Revoke at github.com/settings/tokens.' },
  { name: 'Stripe Live Secret Key', pattern: /sk_live_[0-9a-zA-Z]{24,}/g, severity: 'critical', remediation: 'Revoke at dashboard.stripe.com/apikeys immediately. Use restricted keys.' },
  { name: 'Stripe Test Secret Key', pattern: /sk_test_[0-9a-zA-Z]{24,}/g, severity: 'high', remediation: 'Do not commit test keys to source control.' },
  { name: 'SendGrid API Key', pattern: /SG\.[a-zA-Z0-9_-]{22}\.[a-zA-Z0-9_-]{43}/g, severity: 'critical', remediation: 'Revoke at app.sendgrid.com/settings/api_keys.' },
  { name: 'Twilio Account SID', pattern: /AC[a-zA-Z0-9]{32}/g, severity: 'high', remediation: 'Revoke at console.twilio.com.' },
  { name: 'Google API Key', pattern: /AIza[0-9A-Za-z\-_]{35}/g, severity: 'critical', remediation: 'Revoke at console.cloud.google.com/apis/credentials.' },
  { name: 'Firebase Server Key', pattern: /AAAA[A-Za-z0-9_-]{7}:[A-Za-z0-9_-]{140}/g, severity: 'critical', remediation: 'Regenerate in Firebase Console.' },
  { name: 'Slack Bot Token', pattern: /xox[baprs]-[0-9A-Za-z]{10,48}/g, severity: 'high', remediation: 'Revoke at api.slack.com/apps.' },
  { name: 'Slack Webhook URL', pattern: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9\/]+/g, severity: 'high', remediation: 'Revoke in Slack app settings.' },
  { name: 'Discord Webhook URL', pattern: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g, severity: 'high', remediation: 'Delete and regenerate the webhook in Discord server settings.' },
  { name: 'Private Key (PEM)', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, severity: 'critical', remediation: 'Remove private keys from source code. Use a secrets manager or key management service.' },
  { name: 'Credentials in URL', pattern: /https?:\/\/[^:@\s]+:[^@\s]{3,}@[a-zA-Z0-9.-]+/g, severity: 'critical', remediation: 'Never embed credentials in URLs. Use environment variables for database/service URLs.' },
  { name: 'MongoDB URI with Credentials', pattern: /mongodb(?:\+srv)?:\/\/[^:]+:[^@\s]{3,}@/g, severity: 'critical', remediation: 'Use connection string without credentials, pass via environment variable.' },
  { name: 'PostgreSQL URI with Credentials', pattern: /postgres(?:ql)?:\/\/[^:]+:[^@\s]{3,}@/g, severity: 'critical', remediation: 'Store connection strings in environment variables.' },
  { name: 'OpenAI API Key', pattern: /sk-[A-Za-z0-9]{48}/g, severity: 'critical', remediation: 'Revoke at platform.openai.com/api-keys.' },
  { name: 'NPM Publish Token', pattern: /npm_[A-Za-z0-9]{36}/g, severity: 'high', remediation: 'Revoke at npmjs.com/settings/~/tokens.' },
  { name: 'Shopify Access Token', pattern: /shpat_[a-fA-F0-9]{32}/g, severity: 'critical', remediation: 'Revoke in Shopify Partner Dashboard.' },
];

function maskSecret(value: string): string {
  if (value.length <= 8) return '****';
  return value.slice(0, 4) + '****' + value.slice(-4);
}

function isTestFile(filePath: string): boolean {
  return TEST_PATH_PATTERNS.some((p) => filePath.includes(p));
}

export class SecretsEngine implements Engine {
  name = 'secrets';
  displayName = 'Secret Scanner';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const files = readAllFiles(scanDir);

    for (const file of files) {
      // Skip binary/generated files
      if (SKIP_EXTENSIONS.some((ext) => file.path.endsWith(ext))) continue;
      if (SKIP_PATHS.some((p) => file.path.includes(p + '/'))) continue;

      const isTest = isTestFile(file.path);

      for (const { name, pattern, severity, remediation } of PATTERNS) {
        pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(file.content)) !== null) {
          const value = match[0];
          if (FALSE_POSITIVE_VALUES.test(value)) continue;
          if (isTest && severity !== 'critical') continue; // Allow high in test files only for critical

          const lineStart = file.content.slice(0, match.index).split('\n').length;
          const lines = file.content.split('\n');
          const codeSnippet = lines.slice(Math.max(0, lineStart - 2), lineStart + 1)
            .map((l, i) => `${Math.max(1, lineStart - 1) + i}: ${l.replace(value, maskSecret(value))}`)
            .join('\n');

          yield {
            scanId,
            projectId,
            category: 'secrets',
            severity,
            title: `${name} Exposed in Source Code`,
            description: `A ${name} was found in ${file.path}:${lineStart}. The exposed value is: ${maskSecret(value)}. This credential should be considered compromised.`,
            ruleId: `SECRETS-${name.replace(/\s+/g, '-').toUpperCase()}`,
            cweIds: ['CWE-798', 'CWE-312'],
            cvssScore: severity === 'critical' ? 9.8 : 7.5,
            filePath: file.path,
            lineStart,
            lineEnd: lineStart,
            codeSnippet,
            remediation,
            references: [
              'https://owasp.org/www-community/vulnerabilities/Exposure_of_Private_Information',
              'https://cwe.mitre.org/data/definitions/798.html',
            ],
            fingerprint: makeFingerprint([projectId, 'secrets', name, file.path, String(lineStart)]),
            engineName: 'secrets',
          };
        }
      }

      // Shannon entropy check for high-entropy strings in credential contexts
      const CRED_CONTEXT = /(?:const|let|var)\s+\w*(?:secret|password|token|key|api)\w*\s*=\s*['"`]([A-Za-z0-9+/=_-]{20,})['"`]/gi;
      CRED_CONTEXT.lastIndex = 0;
      let credMatch: RegExpExecArray | null;
      while ((credMatch = CRED_CONTEXT.exec(file.content)) !== null) {
        const value = credMatch[1];
        if (!isHighEntropy(value, 4.5)) continue;
        if (FALSE_POSITIVE_VALUES.test(value)) continue;
        if (isTest) continue;
        // Check if already caught by a specific pattern
        if (PATTERNS.some((p) => { p.pattern.lastIndex = 0; return p.pattern.test(value); })) continue;

        const lineStart = file.content.slice(0, credMatch.index).split('\n').length;
        yield {
          scanId,
          projectId,
          category: 'secrets',
          severity: 'high',
          title: 'High-Entropy String in Credential Variable',
          description: `High-entropy string (likely a secret) found in a credential-named variable at ${file.path}:${lineStart}.`,
          ruleId: 'SECRETS-HIGH-ENTROPY',
          cweIds: ['CWE-798'],
          cvssScore: 7.5,
          filePath: file.path,
          lineStart,
          codeSnippet: `${lineStart}: ${credMatch[0].replace(value, maskSecret(value))}`,
          remediation: 'Move this value to an environment variable or secrets manager.',
          references: ['https://cwe.mitre.org/data/definitions/798.html'],
          fingerprint: makeFingerprint([projectId, 'secrets', 'entropy', file.path, String(lineStart)]),
          engineName: 'secrets',
        };
      }
    }
  }
}
