// scan-lambda/engines/backup-tester/index.ts
// Backup & Restore Testing Engine — validates backup strategy, recovery procedures, and data integrity
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';
import { httpGet, httpRequest } from '../../utils/http-client';

export class BackupTesterEngine implements Engine {
  name = 'backup_restore_testing';
  displayName = 'Backup & Restore Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, targetUrl, scanId, projectId } = context;

    const allFiles = readAllFiles(scanDir, ['.ts', '.js', '.py', '.sh', '.yml', '.yaml', '.tf', '.json']);

    // ─────────────────────────────────────────────────────────────────────────
    // 1. Check for backup strategy in codebase
    // ─────────────────────────────────────────────────────────────────────────
    const hasBackupCode = allFiles.some(f =>
      /backup|restore|snapshot|dump|export|migration/i.test(f.path) ||
      /backup|restore|pg_dump|mysqldump|mongodump|redis-cli.*bgsave/i.test(f.content)
    );

    if (!hasBackupCode) {
      yield {
        scanId, projectId, category: 'backup_restore_testing', severity: 'high',
        title: 'No Backup or Restore Code Detected in Codebase',
        description: 'No evidence of backup, restore, snapshot, or database dump functionality was found in the codebase. Without a documented and tested backup strategy, data loss from accidental deletion, corruption, or ransomware attacks could be permanent.',
        ruleId: 'BACKUP-NO-STRATEGY',
        remediation: 'Implement a backup strategy: automated daily database dumps (pg_dump, mongodump), offsite storage (S3 Glacier), and documented restore runbooks. Follow the 3-2-1 rule: 3 copies, 2 media types, 1 offsite.',
        references: [
          'https://www.veeam.com/blog/321-backup-rule.html',
          'https://aws.amazon.com/backup/',
        ],
        fingerprint: makeFingerprint([projectId, 'backup', 'no-strategy']),
        engineName: this.name,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Backup files exposed in codebase (committed backup files)
    // ─────────────────────────────────────────────────────────────────────────
    const BACKUP_FILE_PATTERNS = [
      /\.sql$/i, /\.dump$/i, /\.bak$/i, /\.backup$/i,
      /\.tar\.gz$/i, /db_backup/i, /database_dump/i,
    ];
    for (const file of allFiles) {
      if (BACKUP_FILE_PATTERNS.some(p => p.test(file.path))) {
        yield {
          scanId, projectId, category: 'backup_restore_testing', severity: 'critical',
          title: `Database Backup File Found in Repository: ${file.path}`,
          description: `A database backup or dump file (${file.path}) was found inside the source code repository. Backup files often contain sensitive PII, credentials, and full data snapshots. If this repository is public or has a breach, the entire database is exposed.`,
          ruleId: 'BACKUP-FILE-COMMITTED', filePath: file.path,
          cweIds: ['CWE-312', 'CWE-200'],
          remediation: 'Immediately remove this file from the repository and purge it from git history (git filter-repo or BFG). Add *.sql, *.dump, *.bak, *.backup to .gitignore.',
          references: ['https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'],
          fingerprint: makeFingerprint([projectId, 'backup', 'file-committed', file.path]),
          engineName: this.name,
        };
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. Check .gitignore for backup exclusions
    // ─────────────────────────────────────────────────────────────────────────
    const gitignoreFile = allFiles.find(f => f.path.endsWith('.gitignore'));
    if (gitignoreFile) {
      const hasBackupIgnore = /\*\.sql|\*\.dump|\*\.bak|\*\.backup|dumps\/|backups\//i.test(gitignoreFile.content);
      if (!hasBackupIgnore) {
        yield {
          scanId, projectId, category: 'backup_restore_testing', severity: 'medium',
          title: '.gitignore Missing Backup File Exclusion Patterns',
          description: '.gitignore does not exclude common backup file extensions (*.sql, *.dump, *.bak, *.backup). A developer may accidentally commit database dumps to source control.',
          ruleId: 'BACKUP-GITIGNORE', filePath: '.gitignore',
          remediation: 'Add to .gitignore:\n*.sql\n*.dump\n*.bak\n*.backup\nbackups/\ndumps/',
          references: ['https://git-scm.com/docs/gitignore'],
          fingerprint: makeFingerprint([projectId, 'backup', 'gitignore']),
          engineName: this.name,
        };
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. Check for automated backup schedule (cron jobs, GitHub Actions, Terraform)
    // ─────────────────────────────────────────────────────────────────────────
    const scheduledBackup = allFiles.some(f =>
      /(cron|schedule|automated.{0,20}backup|backup.{0,20}schedule)/i.test(f.content) ||
      /(aws_backup_plan|google_storage_bucket.*lifecycle|retention_period)/i.test(f.content)
    );
    if (hasBackupCode && !scheduledBackup) {
      yield {
        scanId, projectId, category: 'backup_restore_testing', severity: 'medium',
        title: 'Backup Code Exists But No Automated Schedule Detected',
        description: 'Backup functions exist in the codebase but no automated scheduling (cron, scheduled Lambda, GitHub Actions schedule) was detected. Manual backups are unreliable and often forgotten under operational pressure.',
        ruleId: 'BACKUP-NO-SCHEDULE',
        remediation: 'Automate backups using cron (0 2 * * * /scripts/backup.sh), AWS Backup plans, Cloud Scheduler, or a GitHub Actions scheduled workflow.',
        references: ['https://aws.amazon.com/backup/', 'https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule'],
        fingerprint: makeFingerprint([projectId, 'backup', 'no-schedule']),
        engineName: this.name,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5. Check for backup integrity verification
    // ─────────────────────────────────────────────────────────────────────────
    const hasIntegrityCheck = allFiles.some(f =>
      /(checksum|sha256|md5|verify.{0,20}backup|test.{0,20}restore|validate.{0,20}backup)/i.test(f.content)
    );
    if (hasBackupCode && !hasIntegrityCheck) {
      yield {
        scanId, projectId, category: 'backup_restore_testing', severity: 'medium',
        title: 'No Backup Integrity Verification Detected',
        description: 'Backup code exists but no integrity checking (checksums, test restores) was found. Unverified backups are unreliable — corrupted backups are discovered only when attempting disaster recovery, which is too late.',
        ruleId: 'BACKUP-NO-INTEGRITY',
        remediation: 'After each backup: 1) Generate a SHA-256 checksum of the backup file. 2) Store the checksum separately. 3) Periodically perform test restores to a staging environment to verify recoverability.',
        references: ['https://www.postgresql.org/docs/current/backup-dump.html#BACKUP-DUMP-LARGE'],
        fingerprint: makeFingerprint([projectId, 'backup', 'no-integrity']),
        engineName: this.name,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 6. Check for backup encryption
    // ─────────────────────────────────────────────────────────────────────────
    const hasEncryptedBackup = allFiles.some(f =>
      /(gpg|openssl.*enc|encryption.{0,20}backup|kms.*backup|backup.*encrypt)/i.test(f.content)
    );
    if (hasBackupCode && !hasEncryptedBackup) {
      yield {
        scanId, projectId, category: 'backup_restore_testing', severity: 'high',
        title: 'Backup Process Does Not Appear to Encrypt Backup Data',
        description: 'Backup scripts or code were found, but no encryption of backup data was detected. Unencrypted backups stored offsite or in cloud storage expose sensitive data if the storage is compromised.',
        ruleId: 'BACKUP-NO-ENCRYPTION',
        cweIds: ['CWE-312'],
        remediation: 'Encrypt all backups before storage:\n- GPG: gpg --symmetric --cipher-algo AES256 backup.sql\n- AWS: Use server-side encryption (SSE-KMS) on the S3 destination bucket\n- Store encryption keys separately from backup data.',
        references: ['https://docs.aws.amazon.com/prescriptive-guidance/latest/backup-recovery/encryption.html'],
        fingerprint: makeFingerprint([projectId, 'backup', 'no-encryption']),
        engineName: this.name,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 7. Runtime check — test health endpoint for backup status if available
    // ─────────────────────────────────────────────────────────────────────────
    if (targetUrl) {
      const healthEndpoints = ['/health', '/api/health', '/api/status', '/status'];
      for (const ep of healthEndpoints) {
        try {
          const res = await httpGet(targetUrl.replace(/\/$/, '') + ep);
          if (res.status === 200 && /backup|last_backup|rpo|rto/i.test(res.body)) {
            // Great — backup status is monitored
            yield {
              scanId, projectId, category: 'backup_restore_testing', severity: 'info',
              title: 'Backup Status Monitored via Health Endpoint',
              description: `The health endpoint (${targetUrl + ep}) includes backup status metrics. This is a best practice for operational visibility. Ensure alerting is configured for backup failures.`,
              ruleId: 'BACKUP-HEALTH-OK', url: targetUrl + ep,
              remediation: 'Ensure alerts fire when last_backup age exceeds your RPO target.',
              references: [],
              fingerprint: makeFingerprint([projectId, 'backup', 'health-ok', ep]),
              engineName: this.name,
            };
            break;
          }
        } catch {}
      }

      // Check for exposed backup endpoints
      const BACKUP_PATHS = ['/backup', '/backup.sql', '/dump.sql', '/db.sql', '/database.sql', '/backup.tar.gz'];
      for (const p of BACKUP_PATHS) {
        try {
          const res = await httpRequest(targetUrl.replace(/\/$/, '') + p, {
            method: 'GET', timeoutMs: 4000, followRedirects: false,
          });
          if (res.status === 200 && res.body.length > 100) {
            yield {
              scanId, projectId, category: 'backup_restore_testing', severity: 'critical',
              title: `Exposed Database Backup File at: ${p}`,
              description: `The path ${targetUrl + p} returned HTTP 200 with ${res.body.length} bytes of content. This may be a publicly accessible database backup file — an immediate critical data exposure incident.`,
              ruleId: 'BACKUP-EXPOSED-URL', url: targetUrl + p, httpMethod: 'GET',
              cweIds: ['CWE-200', 'CWE-312'],
              remediation: 'Block access to backup file paths in the web server configuration. Move backups outside the web root immediately.',
              references: ['https://owasp.org/www-community/vulnerabilities/Unrestricted_File_Download'],
              fingerprint: makeFingerprint([projectId, 'backup', 'exposed-url', p, targetUrl]),
              engineName: this.name,
            };
          }
        } catch {}
      }
    }
  }
}
