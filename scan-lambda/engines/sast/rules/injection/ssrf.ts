// scan-lambda/engines/sast/rules/injection/ssrf.ts
import type { RuleResult } from '../../index';
function gl(c:string,i:number){return c.slice(0,i).split('\n').length;}
function sn(c:string,l:number){const ls=c.split('\n');return ls.slice(Math.max(0,l-2),l+2).map((x,idx)=>`${Math.max(1,l-1)+idx}: ${x}`).join('\n');}
const PATTERNS=[
  {re:/fetch\s*\(\s*(?!['"`]https?:\/\/(?!.*(?:req\.|query\.|params\.|body\.)))[^)]*(?:req\.|query\.|params\.|body\.|\binput\b|\burl\b)/g, title:'SSRF via fetch() with user-controlled URL'},
  {re:/axios\.(?:get|post|put|request)\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.)/g, title:'SSRF via axios with user-controlled URL'},
  {re:/https?\.(?:get|request)\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.)/g, title:'SSRF via http.get with user-controlled URL'},
  {re:/requests\.(?:get|post)\s*\(\s*[^,)]*(?:request\.|query|environ)/g, title:'SSRF via requests.get() (Python)'},
  {re:/urllib\.request\.urlopen\s*\(/g, title:'SSRF via urllib.request.urlopen'},
];
export function detectSSRF(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.php','.rb','.go'].includes(ext))return[];
  const r:RuleResult[]=[];
  for(const{re,title}of PATTERNS){re.lastIndex=0;let m:RegExpExecArray|null;
    while((m=re.exec(c))!==null){const l=gl(c,m.index);r.push({title,description:`Server-Side Request Forgery risk at ${f}:${l}. User-controlled URL used in server-side HTTP request.`,severity:'high',ruleId:'SAST-SSRF-001',cweIds:['CWE-918'],cvssScore:8.6,lineStart:l,codeSnippet:sn(c,l),remediation:'Validate URLs against an allowlist of permitted hosts. Block internal IP ranges (127.0.0.1, 169.254.x.x, 10.x.x.x, 192.168.x.x). Use a URL parsing library to extract and validate the hostname.',references:['https://owasp.org/www-community/attacks/Server_Side_Request_Forgery','https://cwe.mitre.org/data/definitions/918.html']});if(r.length>=10)return r;}}
  return r;
}
