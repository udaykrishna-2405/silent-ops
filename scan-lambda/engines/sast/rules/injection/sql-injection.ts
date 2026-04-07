// scan-lambda/engines/sast/rules/injection/sql-injection.ts
import type { RuleResult } from '../../index';

const SQL_PATTERNS = [
  // JS/TS string concatenation into SQL
  /(?:query|execute|raw|sql)\s*\(\s*[`'"]\s*SELECT.+\+\s*(?:req\.|request\.|params\.|query\.|body\.)/gi,
  /(?:query|execute|raw|sql)\s*\(\s*[`'"]\s*(?:INSERT|UPDATE|DELETE|DROP|EXEC).+\+/gi,
  // Template literals in SQL
  /(?:query|execute|sql)\s*\(\s*`[^`]*\$\{(?:req|request|params|query|body|input|user)/gi,
  // Python cursor.execute
  /cursor\.execute\s*\(\s*['"]\s*SELECT.+%\s*(?:\(|[a-z_]+)/gi,
  /cursor\.execute\s*\(\s*f['"]/gi,
  // PHP
  /mysql_query\s*\(\s*["'][^"']*\.\s*\$/gi,
  /\$_(?:GET|POST|REQUEST)\[.+\].+\btable\b/gi,
];

const ERROR_MSGS = [
  /sql\s*syntax|mysql_fetch|ORA-\d+|SQLite3\.|pg_query|SQLSTATE|syntax error.*sql/i,
];

function getLineInfo(content: string, match: RegExpExecArray): { lineStart: number; codeSnippet: string } {
  const before = content.slice(0, match.index);
  const lineStart = before.split('\n').length;
  const lines = content.split('\n');
  const start = Math.max(0, lineStart - 2);
  const end = Math.min(lines.length - 1, lineStart + 2);
  return {
    lineStart,
    codeSnippet: lines.slice(start, end + 1).map((l, i) => `${start + i + 1}: ${l}`).join('\n'),
  };
}

export function detectSQLInjection(filePath: string, content: string, ext: string): RuleResult[] {
  const results: RuleResult[] = [];
  if (!['.ts', '.js', '.tsx', '.jsx', '.py', '.php', '.java', '.rb', '.go'].includes(ext)) return results;

  for (const pattern of SQL_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      const { lineStart, codeSnippet } = getLineInfo(content, match);
      results.push({
        title: 'SQL Injection Vulnerability',
        description: `Unsanitized user input directly concatenated into SQL query at ${filePath}:${lineStart}. An attacker can manipulate the query to access, modify, or delete data.`,
        severity: 'critical',
        ruleId: 'SAST-SQL-001',
        cweIds: ['CWE-89'],
        cvssScore: 9.8,
        lineStart,
        lineEnd: lineStart,
        codeSnippet,
        remediation: 'Use parameterized queries or prepared statements. Never concatenate user input into SQL strings. Example: db.query("SELECT * FROM users WHERE id = ?", [userId])',
        references: ['https://owasp.org/www-community/attacks/SQL_Injection', 'https://cwe.mitre.org/data/definitions/89.html'],
      });
      if (results.length >= 20) return results; // cap per file
    }
  }
  return results;
}
