// scan-lambda/engines/sast/rules/auth/jwt-issues.ts
import type { RuleResult } from '../../index';
export function detectJWTIssues(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/jwt\.sign\s*\([^,]+,\s*['"`][^'"`]{0,10}['"`]/g,t:'JWT Signed with Weak Secret'},
    {re:/expiresIn\s*:\s*['"`](?:\d{3,}d|\d+ years?|never)['"`]/g,t:'JWT with Excessive Expiration'},
    {re:/algorithm\s*:\s*['"`]RS256['"`][^}]*secret:/g,t:'JWT RS256 Algorithm with Symmetric Secret (mismatch)'},
  ];
  for(const{re,t}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`JWT security issue at ${f}:${l}.`,severity:'high',ruleId:'SAST-JWT-001',cweIds:['CWE-347'],cvssScore:7.5,lineStart:l,remediation:'Use strong JWT secrets (>256 bits). Set reasonable expiration (15m-1h). Use RS256 with proper key pair management.',references:['https://owasp.org/www-community/vulnerabilities/JSON_Web_Token_Cheat_Sheet_for_Java','https://cwe.mitre.org/data/definitions/347.html']});if(r.length>=10)return r;}}
  return r;
}
