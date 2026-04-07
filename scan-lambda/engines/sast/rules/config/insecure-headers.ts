// scan-lambda/engines/sast/rules/config/insecure-headers.ts
import type { RuleResult } from '../../index';
export function detectInsecureHeaders(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.ts'].includes(ext))return[];
  const r:RuleResult[]=[];
  // next.config missing headers
  if(f.includes('next.config')){
    if(!c.includes('headers()')){
      r.push({title:'Missing Security Headers Configuration (next.config)',description:`${f} does not define security headers. This leaves the app vulnerable to clickjacking, MIME sniffing, and XSS.`,severity:'medium',ruleId:'SAST-HDR-001',cweIds:['CWE-116'],cvssScore:5.3,remediation:'Add a headers() function to next.config.js with Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security.',references:['https://nextjs.org/docs/advanced-features/security-headers']});
    }
  }
  // express helmet missing
  if(/express\(\)/.test(c) && !/helmet/.test(c)){
    const l=1;
    r.push({title:'Express App Missing Helmet Security Headers',description:`${f}: Express application does not use helmet middleware, leaving HTTP security headers unset.`,severity:'medium',ruleId:'SAST-HDR-002',cweIds:['CWE-116'],cvssScore:5.3,lineStart:l,remediation:'Add helmet middleware: const helmet = require("helmet"); app.use(helmet());',references:['https://helmetjs.github.io/','https://owasp.org/www-community/controls/HTTP_Headers']});
  }
  return r;
}
