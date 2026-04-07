// scan-lambda/engines/sast/rules/injection/ldap-injection.ts
import type { RuleResult } from '../../index';
export function detectLDAPInjection(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.java'].includes(ext))return[];
  const r:RuleResult[]=[];
  const patterns=[
    /ldap(?:client|search)\s*\.\s*(?:search|modify|add)\s*\([^)]*(?:req\.|query\.|body\.)/gi,
    /ldap_search\s*\([^)]*\$_(?:GET|POST|REQUEST)/gi,
  ];
  for(const re of patterns){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:'LDAP Injection',description:`LDAP query constructed with user input at ${f}:${l}.`,severity:'high',ruleId:'SAST-LDAP-001',cweIds:['CWE-90'],cvssScore:7.5,lineStart:l,remediation:'Escape all user input before including in LDAP queries using an LDAP encoding function. Use a whitelist to validate input characters.',references:['https://owasp.org/www-community/attacks/LDAP_Injection','https://cwe.mitre.org/data/definitions/90.html']});}}
  return r;
}
