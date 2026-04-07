// scan-lambda/engines/sast/rules/injection/template-injection.ts
import type { RuleResult } from '../../index';
export function detectTemplateInjection(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.rb','.php'].includes(ext))return[];
  const r:RuleResult[]=[];
  const patterns=[
    {re:/eval\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.|input)/g,t:'Template/Code Injection via eval()'},
    {re:/new\s+Function\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|params\.|body\.)/g,t:'Code Injection via new Function()'},
    {re:/handlebars\.compile\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|body\.)/g,t:'Template Injection via Handlebars.compile()'},
    {re:/ejs\.render\s*\(\s*(?!['"`])[^)]*(?:req\.|query\.|body\.)/g,t:'Template Injection via EJS render'},
    {re:/pug\.render\s*\(\s*(?!['"`])[^)]*(?:req\.|body\.)/g,t:'Template Injection via Pug render'},
    {re:/jinja2\.Template\s*\(\s*(?!['"`])[^)]*(?:request\.|input)/g,t:'Template Injection via Jinja2.Template()'},
  ];
  for(const{re,t}of patterns){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Template/code injection at ${f}:${l}. User input passed to a template engine or eval.`,severity:'critical',ruleId:'SAST-TMPL-001',cweIds:['CWE-94'],cvssScore:9.8,lineStart:l,remediation:'Never pass user input to eval(), new Function(), or template engines. Use static templates with escaped variables only.',references:['https://owasp.org/www-community/attacks/Server_Side_Template_Injection','https://cwe.mitre.org/data/definitions/94.html']});if(r.length>=10)return r;}}
  return r;
}
