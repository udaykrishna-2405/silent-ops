// scan-lambda/engines/sast/rules/injection/xss.ts
import type { RuleResult } from '../../index';
function getLine(content: string, idx: number) { return content.slice(0, idx).split('\n').length; }
function snippet(content: string, line: number) {
  const lines = content.split('\n');
  return lines.slice(Math.max(0, line-2), line+2).map((l,i)=>`${Math.max(1,line-1)+i}: ${l}`).join('\n');
}
const XSS_PATTERNS = [
  { re: /innerHTML\s*=\s*(?!['"`]<)/g, title: 'DOM-Based XSS via innerHTML' },
  { re: /outerHTML\s*=\s*(?!['"`]<)/g, title: 'DOM-Based XSS via outerHTML' },
  { re: /document\.write\s*\(/g, title: 'XSS via document.write' },
  { re: /dangerouslySetInnerHTML\s*=\s*\{\s*\{[^}]*__html\s*:[^}]*(?:req\.|query\.|params\.|body\.)/g, title: 'React XSS via dangerouslySetInnerHTML' },
  { re: /v-html\s*=\s*["'][^"']*(?:req\.|user\.|input\.)/g, title: 'Vue XSS via v-html directive' },
  { re: /\{\{\s*(?:request|req|input|user_input|query)\./g, title: 'Unescaped template variable (potential XSS)' },
  { re: /eval\s*\(\s*(?:req|request|query|params|body|input|data)\./g, title: 'XSS via eval with user input' },
];
export function detectXSS(filePath: string, content: string, ext: string): RuleResult[] {
  if (!['.ts','.tsx','.js','.jsx','.html','.htm','.php','.py','.rb'].includes(ext)) return [];
  const results: RuleResult[] = [];
  for (const { re, title } of XSS_PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      const line = getLine(content, m.index);
      results.push({ title, description: `Potential XSS at ${filePath}:${line}. Unescaped user-controlled data may be rendered as HTML.`, severity: 'high', ruleId: 'SAST-XSS-001', cweIds: ['CWE-79'], cvssScore: 7.2, lineStart: line, codeSnippet: snippet(content, line), remediation: 'Sanitize user input before rendering. Use textContent instead of innerHTML. For React, never use dangerouslySetInnerHTML with user data. Use DOMPurify.sanitize() if HTML rendering is required.', references: ['https://owasp.org/www-community/attacks/xss/', 'https://cwe.mitre.org/data/definitions/79.html'] });
      if (results.length >= 10) return results;
    }
  }
  return results;
}
