// scan-lambda/engines/database-tester/index.ts
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

export class DatabaseTesterEngine implements Engine {
  name = 'database_testing';
  displayName = 'Database Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const files = readAllFiles(scanDir, ['.ts', '.js', '.py', '.sql', '.prisma']);

    for (const file of files) {
      // Unparameterized queries
      const rawQuery = /(?:query|execute)\s*\(\s*[`'"]\s*(?:SELECT|INSERT|UPDATE|DELETE).*?\+\s*(?![\s]*[`'"]\s*\))/gi;
      rawQuery.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = rawQuery.exec(file.content)) !== null) {
        const l = file.content.slice(0, m.index).split('\n').length;
        yield { scanId, projectId, category: 'database_testing', severity: 'critical', title: 'Unparameterized Database Query', description: `Raw string concatenation in DB query at ${file.path}:${l}.`, ruleId: 'DB-PARAM-001', filePath: file.path, lineStart: l, cweIds: ['CWE-89'], cvssScore: 9.8, remediation: 'Use parameterized queries or an ORM with built-in escaping.', references: ['https://owasp.org/www-community/attacks/SQL_Injection'], fingerprint: makeFingerprint([projectId, 'db', 'unparameterized', file.path, String(l)]), engineName: this.name };
      }

      // Prisma: missing field-level encryption markers on sensitive fields
      if (file.path.endsWith('.prisma')) {
        const sensitiveFields = /(?:password|creditCard|ssn|socialSecurity|dateOfBirth)\s+String/gi;
        sensitiveFields.lastIndex = 0;
        while ((m = sensitiveFields.exec(file.content)) !== null) {
          const l = file.content.slice(0, m.index).split('\n').length;
          yield { scanId, projectId, category: 'database_testing', severity: 'high', title: 'Sensitive Field in Prisma Schema (Consider Encryption)', description: `Field at ${file.path}:${l} stores sensitive data without encryption annotation.`, ruleId: 'DB-ENCRYPT-001', filePath: file.path, lineStart: l, cweIds: ['CWE-312'], cvssScore: 7.5, remediation: 'Use PII-aware field encryption (e.g., Prisma Vault, column-level encryption) for sensitive data.', references: ['https://www.prisma.io/blog/data-privacy-prisma'], fingerprint: makeFingerprint([projectId, 'db', 'unencrypted-field', file.path, m[0]]), engineName: this.name };
        }
      }

      // Connection string with credentials
      const connStr = /(?:DATABASE_URL|CONNECTION_STRING)\s*=\s*['"]/gi;
      connStr.lastIndex = 0;
      while ((m = connStr.exec(file.content)) !== null) {
        const snippet = file.content.slice(m.index, m.index + 100);
        if (/:[^@]+@/.test(snippet)) {
          const l = file.content.slice(0, m.index).split('\n').length;
          yield { scanId, projectId, category: 'database_testing', severity: 'critical', title: 'Database Connection String with Hardcoded Credentials', description: `Database credentials embedded in connection string at ${file.path}:${l}.`, ruleId: 'DB-CREDS-001', filePath: file.path, lineStart: l, cweIds: ['CWE-798'], cvssScore: 9.8, remediation: 'Use environment variables for connection strings. Never commit credentials.', references: ['https://owasp.org/Top10/A02_2021-Cryptographic_Failures/'], fingerprint: makeFingerprint([projectId, 'db', 'conn-creds', file.path, String(l)]), engineName: this.name };
        }
      }
    }
  }
}
