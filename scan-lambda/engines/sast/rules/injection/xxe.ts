// scan-lambda/engines/sast/rules/injection/xxe.ts
import type { RuleResult } from '../../index';
export function detectXXE(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.php','.java','.xml'].includes(ext))return[];
  const r:RuleResult[]=[];
  const patterns=[
    {re:/DOMParser\s*\(\s*\)\.parseFromString/g,t:'XXE via DOMParser without entity restriction'},
    {re:/xml2js\.parseString\s*\(/g,t:'XXE via xml2js (verify entity expansion disabled)'},
    {re:/libxml\./g,t:'XXE via libxml (check LIBXML_NOENT flag)'},
    {re:/DocumentBuilderFactory\.newInstance\s*\(\s*\)/g,t:'XXE via Java DocumentBuilderFactory'},
    {re:/XMLReader::expand_entities/g,t:'XXE via PHP XMLReader with entities enabled'},
  ];
  for(const{re,t}of patterns){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`XXE vulnerability at ${f}:${l}. XML parser may process external entity references.`,severity:'high',ruleId:'SAST-XXE-001',cweIds:['CWE-611'],cvssScore:7.5,lineStart:l,remediation:'Disable external entity processing. For DOMParser: configure CSP. For xml2js: set explicitCharkey. For Java: setFeature("http://apache.org/xml/features/disallow-doctype-decl", true).',references:['https://owasp.org/www-community/vulnerabilities/XML_External_Entity_(XXE)_Processing','https://cwe.mitre.org/data/definitions/611.html']});}}
  return r;
}
