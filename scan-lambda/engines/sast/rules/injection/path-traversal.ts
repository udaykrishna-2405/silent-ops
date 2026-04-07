// scan-lambda/engines/sast/rules/injection/path-traversal.ts
import type { RuleResult } from '../../index';
function gl(c:string,i:number){return c.slice(0,i).split('\n').length;}
function sn(c:string,l:number){const ls=c.split('\n');return ls.slice(Math.max(0,l-2),l+2).map((x,idx)=>`${Math.max(1,l-1)+idx}: ${x}`).join('\n');}
const PATTERNS=[
  {re:/fs\.(?:readFile|writeFile|readFileSync|writeFileSync|createReadStream|existsSync)\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.)/g,title:'Path Traversal via fs operation'},
  {re:/open\s*\(\s*f?['"]/g,title:'Potential Path Traversal via open() with f-string (Python)'},
  {re:/file_get_contents\s*\(\s*\$_(?:GET|POST|REQUEST)/g,title:'Path Traversal via file_get_contents (PHP)'},
  {re:/path\.(?:join|resolve)\s*\([^)]*(?:req\.|query\.|params\.|body\.)/g,title:'Path Traversal via path.join with user input'},
];
export function detectPathTraversal(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.php','.rb','.go'].includes(ext))return[];
  const r:RuleResult[]=[];
  for(const{re,title}of PATTERNS){re.lastIndex=0;let m:RegExpExecArray|null;
    while((m=re.exec(c))!==null){const l=gl(c,m.index);r.push({title,description:`Path traversal risk at ${f}:${l}. User input used in file path operation without validation.`,severity:'high',ruleId:'SAST-PATH-001',cweIds:['CWE-22'],cvssScore:7.5,lineStart:l,codeSnippet:sn(c,l),remediation:'Validate and sanitize file paths. Use path.resolve() and verify the result starts with an allowed base directory. Never allow "../" in file paths.',references:['https://owasp.org/www-community/attacks/Path_Traversal','https://cwe.mitre.org/data/definitions/22.html']});if(r.length>=10)return r;}}
  return r;
}
