// scan-lambda/engines/sast/rules/injection/command-injection.ts
import type { RuleResult } from '../../index';
function getLine(c: string, i: number) { return c.slice(0,i).split('\n').length; }
function snippet(c: string, l: number) { const ls = c.split('\n'); return ls.slice(Math.max(0,l-2),l+2).map((x,i)=>`${Math.max(1,l-1)+i}: ${x}`).join('\n'); }
const PATTERNS = [
  { re: /(?:exec|execSync)\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.|input\.)/g, title: 'Command Injection via exec()' },
  { re: /(?:spawn|spawnSync)\s*\(\s*(?!['"`])[^,)]*(?:req\.|query\.|params\.|body\.)/g, title: 'Command Injection via spawn()' },
  { re: /os\.system\s*\(\s*f?['"]/g, title: 'Command Injection via os.system()' },
  { re: /subprocess\.(?:call|run|Popen)\s*\(\s*(?:f['"']|[^,\s]*(?:req\.|input\.|query\.))/g, title: 'Command Injection via subprocess' },
  { re: /shell_exec\s*\(\s*\$_(?:GET|POST|REQUEST)/g, title: 'Command Injection via shell_exec (PHP)' },
  { re: /`[^`]*\$\{(?:req|query|params|body|input)\./g, title: 'Command Injection via template literal shell command' },
];
export function detectCommandInjection(f: string, c: string, ext: string): RuleResult[] {
  if (!['.ts','.js','.py','.php','.rb','.go','.sh'].includes(ext)) return [];
  const results: RuleResult[] = [];
  for (const { re, title } of PATTERNS) { re.lastIndex=0; let m: RegExpExecArray|null; while((m=re.exec(c))!==null){const l=getLine(c,m.index); results.push({title,description:`Command injection risk at ${f}:${l}. User input passed to shell command executor.`,severity:'critical',ruleId:'SAST-CMD-001',cweIds:['CWE-78'],cvssScore:9.0,lineStart:l,codeSnippet:snippet(c,l),remediation:'Avoid executing shell commands with user input. If necessary, use argument arrays (not shell strings) and validate/allowlist inputs.',references:['https://owasp.org/www-community/attacks/Command_Injection','https://cwe.mitre.org/data/definitions/78.html']}); if(results.length>=10) return results; } }
  return results;
}
