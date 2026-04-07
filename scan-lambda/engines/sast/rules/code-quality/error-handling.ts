// scan-lambda/engines/sast/rules/code-quality/error-handling.ts
import type { RuleResult } from '../../index';
export function detectMissingErrorHandling(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/catch\s*\(\s*(?:e|err|error)\s*\)\s*\{\s*\}/g,t:'Empty Catch Block'},
    {re:/\.catch\s*\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/g,t:'Empty Promise .catch Handler'},
    {re:/async\s+function[^{]+\{(?:(?!\btry\b).)*await[^}]+\}/gs,t:'Async Function Missing try/catch Around await'},
  ];
  for(const{re,t}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Missing error handling at ${f}:${l}. Errors silently swallowed.`,severity:'medium',ruleId:'SAST-ERR-001',cweIds:['CWE-755','CWE-390'],cvssScore:5.3,lineStart:l,remediation:'Handle errors explicitly. Log unexpected errors. Propagate errors to the caller or transform them into user-facing API responses.',references:['https://cwe.mitre.org/data/definitions/755.html']});if(r.length>=10)return r;}}
  return r;
}
