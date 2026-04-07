// scan-lambda/engines/sast/rules/config/debug-mode.ts
import type { RuleResult } from '../../index';
export function detectDebugMode(f:string,c:string,ext:string):RuleResult[]{
  const r:RuleResult[]=[];
  const P=[
    {re:/DEBUG\s*=\s*True/g,ext:['.py','.env','.cfg'],t:'Debug Mode Enabled (Python)'},
    {re:/NODE_ENV\s*[!=]=\s*['"`]development['"`]/g,ext:['.ts','.js'],t:'NODE_ENV set to development in source'},
    {re:/app\.use\s*\(\s*morgan\s*\(\s*['"`]dev['"`]/g,ext:['.ts','.js'],t:'Morgan dev logging enabled (verbose logging in production)'},
    {re:/console\.\s*(?:log|debug|error|warn)\s*\([^)]*(?:password|token|secret|key|auth)/gi,ext:['.ts','.js'],t:'Sensitive Data Logged to Console'},
    {re:/DEBUG=true/gi,ext:['.env'],t:'DEBUG flag enabled in .env'},
  ];
  for(const{re,ext:exts,t}of P){if(exts&&!exts.some(e=>f.endsWith(e)||ext===e))continue;re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Debug configuration issue at ${f}:${l}.`,severity:'medium',ruleId:'SAST-DEBUG-001',cweIds:['CWE-489','CWE-215'],cvssScore:5.3,lineStart:l,remediation:'Disable debug mode in production. Remove or guard debug logging. Use environment-aware configuration.',references:['https://owasp.org/www-community/vulnerabilities/ASP_NET_Debug_Mode','https://cwe.mitre.org/data/definitions/489.html']});if(r.length>=5)return r;}}
  return r;
}
