// scan-lambda/engines/sast/rules/auth/insecure-deserialization.ts
import type { RuleResult } from '../../index';
export function detectInsecureDeserialization(f:string,c:string,ext:string):RuleResult[]{
  const r:RuleResult[]=[];
  const P=[
    {re:/pickle\.loads\s*\(/g,ext:['.py'],t:'Insecure Pickle Deserialization'},
    {re:/yaml\.load\s*\([^,)]*\)/g,ext:['.py'],t:'Unsafe yaml.load() (use SafeLoader)'},
    {re:/unserialize\s*\(\s*\$_(?:GET|POST|REQUEST|COOKIE)/g,ext:['.php'],t:'PHP unserialize() with User Input'},
    {re:/ObjectInputStream/g,ext:['.java'],t:'Java ObjectInputStream Deserialization'},
    {re:/JSON\.parse\s*\([^)]*(?:req\.|body\.|query\.)/g,ext:['.ts','.js'],t:'Unsafe JSON.parse with user input (verify input is trusted)'},
  ];
  for(const{re,ext:exts,t}of P){if(!exts.includes(ext))continue;re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Insecure deserialization at ${f}:${l}.`,severity:'high',ruleId:'SAST-DESER-001',cweIds:['CWE-502'],cvssScore:8.1,lineStart:l,remediation:'Avoid deserializing user-supplied data. Use JSON with schema validation. For Python YAML: always use yaml.safe_load().',references:['https://owasp.org/Top10/A08_2021-Software_and_Data_Integrity_Failures/','https://cwe.mitre.org/data/definitions/502.html']});if(r.length>=10)return r;}}
  return r;
}
