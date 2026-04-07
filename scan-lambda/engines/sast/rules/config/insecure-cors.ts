// scan-lambda/engines/sast/rules/config/insecure-cors.ts
import type { RuleResult } from '../../index';
export function detectInsecureCORS(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/cors\s*\(\s*\{\s*origin\s*:\s*['"`]\*['"`][^}]*credentials\s*:\s*true/gs,t:"CORS Wildcard Origin with Credentials",sv:'high' as const},
    {re:/Access-Control-Allow-Origin['"]\s*:\s*['"`]\*['"`]/g,t:"CORS Wildcard Origin Header",sv:'medium' as const},
    {re:/cors\s*\(\s*\{\s*origin\s*:\s*\(\s*origin\s*,\s*callback\s*\)\s*=>\s*callback\s*\(\s*null\s*,\s*true\s*\)/g,t:"CORS: All Origins Allowed",sv:'high' as const},
  ];
  for(const{re,t,sv}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Insecure CORS configuration at ${f}:${l}. This allows cross-origin requests from any domain.`,severity:sv,ruleId:'SAST-CORS-001',cweIds:['CWE-942'],cvssScore:sv==='high'?8.1:5.3,lineStart:l,remediation:'Specify an explicit allowlist of origins. Never combine wildcard origin (*) with credentials:true.',references:['https://owasp.org/www-community/attacks/CORS_OriginHeaderScrutiny','https://cwe.mitre.org/data/definitions/942.html']});if(r.length>=5)return r;}}
  return r;
}
