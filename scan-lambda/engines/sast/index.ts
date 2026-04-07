// scan-lambda/engines/sast/index.ts
// SAST Engine — Static Application Security Testing
// Pure TypeScript AST-based analyzer, zero external tools

import * as fs from 'fs';
import * as path from 'path';
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { SOURCE_EXTENSIONS, TEMPLATE_EXTENSIONS, CONFIG_EXTENSIONS } from '../../utils/file-reader';

// Rule modules
import { detectSQLInjection } from './rules/injection/sql-injection';
import { detectXSS } from './rules/injection/xss';
import { detectCommandInjection } from './rules/injection/command-injection';
import { detectPathTraversal } from './rules/injection/path-traversal';
import { detectSSRF } from './rules/injection/ssrf';
import { detectXXE } from './rules/injection/xxe';
import { detectTemplateInjection } from './rules/injection/template-injection';
import { detectLDAPInjection } from './rules/injection/ldap-injection';
import { detectHardcodedCredentials } from './rules/auth/hardcoded-credentials';
import { detectWeakCrypto } from './rules/auth/weak-cryptography';
import { detectBrokenAuth } from './rules/auth/broken-auth';
import { detectInsecureDeserialization } from './rules/auth/insecure-deserialization';
import { detectJWTIssues } from './rules/auth/jwt-issues';
import { detectInsecureCORS } from './rules/config/insecure-cors';
import { detectDebugMode } from './rules/config/debug-mode';
import { detectInsecureHeaders } from './rules/config/insecure-headers';
import { detectPrototypePollution } from './rules/config/prototype-pollution';
import { detectMissingErrorHandling } from './rules/code-quality/error-handling';
import { detectMemoryLeak } from './rules/code-quality/memory-leak';
import { detectIaCMisconfig } from './rules/cloud/iac-misconfig';

export class SASTEngine implements Engine {
  name = 'sast';
  displayName = 'SAST — Static Code Analysis';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;
    const allExtensions = [...SOURCE_EXTENSIONS, ...TEMPLATE_EXTENSIONS, ...CONFIG_EXTENSIONS];

    // Walk all files
    const files = this.walkFiles(scanDir, allExtensions);

    for (const { filePath, content } of files) {
      const ext = path.extname(filePath).toLowerCase();
      const relPath = filePath.replace(scanDir + path.sep, '').replace(/\\/g, '/');

      // Run each rule against this file
      const ruleResults = [
        ...detectSQLInjection(relPath, content, ext),
        ...detectXSS(relPath, content, ext),
        ...detectCommandInjection(relPath, content, ext),
        ...detectPathTraversal(relPath, content, ext),
        ...detectSSRF(relPath, content, ext),
        ...detectXXE(relPath, content, ext),
        ...detectTemplateInjection(relPath, content, ext),
        ...detectLDAPInjection(relPath, content, ext),
        ...detectHardcodedCredentials(relPath, content, ext),
        ...detectWeakCrypto(relPath, content, ext),
        ...detectBrokenAuth(relPath, content, ext),
        ...detectInsecureDeserialization(relPath, content, ext),
        ...detectJWTIssues(relPath, content, ext),
        ...detectInsecureCORS(relPath, content, ext),
        ...detectDebugMode(relPath, content, ext),
        ...detectInsecureHeaders(relPath, content, ext),
        ...detectPrototypePollution(relPath, content, ext),
        ...detectMissingErrorHandling(relPath, content, ext),
        ...detectMemoryLeak(relPath, content, ext),
        ...detectIaCMisconfig(relPath, content, ext),
      ];

      for (const result of ruleResults) {
        yield {
          scanId,
          projectId,
          category: 'sast',
          severity: result.severity,
          title: result.title,
          description: result.description,
          ruleId: result.ruleId,
          cweIds: result.cweIds,
          cvssScore: result.cvssScore,
          filePath: relPath,
          lineStart: result.lineStart,
          lineEnd: result.lineEnd,
          codeSnippet: result.codeSnippet,
          remediation: result.remediation,
          references: result.references,
          fingerprint: makeFingerprint([projectId, 'sast', result.ruleId ?? '', relPath, String(result.lineStart)]),
          engineName: 'sast',
        };
      }
    }
  }

  private walkFiles(dir: string, extensions: string[]): Array<{ filePath: string; content: string }> {
    const results: Array<{ filePath: string; content: string }> = [];
    const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '__pycache__', 'vendor', '.gradle', 'target', 'coverage']);

    function walk(currentDir: string) {
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(currentDir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
          if (!SKIP_DIRS.has(entry.name)) walk(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (!extensions.includes(ext)) continue;
          try {
            const content = fs.readFileSync(fullPath, 'utf8');
            if (content.length < 1024 * 1024) { // skip files > 1MB
              results.push({ filePath: fullPath, content });
            }
          } catch {}
        }
      }
    }
    walk(dir);
    return results;
  }
}

// Rule result type used by all rule modules
export interface RuleResult {
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  ruleId: string;
  cweIds?: string[];
  cvssScore?: number;
  lineStart?: number;
  lineEnd?: number;
  codeSnippet?: string;
  remediation?: string;
  references?: string[];
}
