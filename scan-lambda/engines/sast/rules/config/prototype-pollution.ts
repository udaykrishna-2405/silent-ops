// scan-lambda/engines/sast/rules/config/prototype-pollution.ts
import type { RuleResult } from '../../index';
export function detectPrototypePollution(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/\[['"`]__proto__['"`]\]\s*=/g,t:'Prototype Pollution via __proto__ Assignment'},
    {re:/\.constructor\.prototype\s*=/g,t:'Prototype Pollution via constructor.prototype'},
    {re:/Object\.assign\s*\([^,)]*,\s*(?:req\.|body\.|query\.)/g,t:'Prototype Pollution via Object.assign with user input'},
    {re:/\.\s*merge\s*\(\s*(?!{)[^)]*(?:req\.|body\.|query\.)/g,t:'Potential Prototype Pollution via deep merge'},
  ];
  for(const{re,t}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Prototype pollution risk at ${f}:${l}. User-controlled data may modify Object.prototype.`,severity:'high',ruleId:'SAST-PROTO-001',cweIds:['CWE-1321'],cvssScore:7.5,lineStart:l,remediation:'Use Object.create(null) for plain data objects. Validate and sanitize keys before merging. Use JSON Schema validation. Never allow __proto__, constructor, or prototype as keys.',references:['https://owasp.org/www-community/attacks/Prototype_Pollution','https://cwe.mitre.org/data/definitions/1321.html']});if(r.length>=5)return r;}}
  return r;
}
