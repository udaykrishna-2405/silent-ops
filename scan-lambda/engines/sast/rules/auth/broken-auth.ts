// scan-lambda/engines/sast/rules/auth/broken-auth.ts
import type { RuleResult } from '../../index';
export function detectBrokenAuth(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/jwt\.verify\s*\([^)]*algorithms\s*:\s*\[\s*['"`]none['"`]\s*\]/g,t:"JWT 'none' Algorithm Bypass",sv:'critical' as const,cwe:'CWE-287'},
    {re:/ignoreExpiration\s*:\s*true/g,t:'JWT Expiration Ignored',sv:'high' as const,cwe:'CWE-613'},
    {re:/jwt\.decode\s*\(/g,t:'JWT Decoded Without Verification',sv:'high' as const,cwe:'CWE-287'},
    {re:/session\.secret\s*=\s*['"`][^'"`]{0,12}['"`]/g,t:'Weak Session Secret (< 12 chars)',sv:'high' as const,cwe:'CWE-330'},
    {re:/express-session\b[^]*?secret\s*:\s*['"`][^'"`]{0,12}['"`]/gs,t:'Weak Express Session Secret',sv:'high' as const,cwe:'CWE-330'},
  ];
  for(const{re,t,sv,cwe}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Authentication vulnerability at ${f}:${l}.`,severity:sv,ruleId:'SAST-AUTH-001',cweIds:[cwe],cvssScore:sv==='critical'?9.8:8.1,lineStart:l,remediation:'Verify JWT signatures. Enforce token expiration. Use cryptographically strong session secrets (32+ bytes).',references:['https://owasp.org/Top10/A07_2021-Identification_and_Authentication_Failures/','https://cwe.mitre.org/data/definitions/287.html']});if(r.length>=10)return r;}}
  return r;
}
