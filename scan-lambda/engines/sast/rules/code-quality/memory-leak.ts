// scan-lambda/engines/sast/rules/code-quality/memory-leak.ts
import type { RuleResult } from '../../index';
export function detectMemoryLeak(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/setInterval\s*\([^)]+\)(?![^]*clearInterval)/g,t:'setInterval Without clearInterval (Potential Memory Leak)'},
    {re:/addEventListener\s*\([^)]+\)(?![^]*removeEventListener)/g,t:'addEventListener Without removeEventListener (Potential Memory Leak)'},
    {re:/new\s+(?:WebSocket|EventSource|MQTTClient)\s*\([^)]*\)(?![^]*\.close\s*\(\s*\))/g,t:'Connection Object Not Closed (Potential Resource Leak)'},
  ];
  for(const{re,t}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Potential memory/resource leak at ${f}:${l}.`,severity:'medium',ruleId:'SAST-MEM-001',cweIds:['CWE-401'],cvssScore:4.3,lineStart:l,remediation:'Always clean up timers, event listeners, and connections. Use cleanup functions in useEffect() return or component lifecycle methods.',references:['https://cwe.mitre.org/data/definitions/401.html']});if(r.length>=5)return r;}}
  return r;
}
