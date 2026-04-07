// scan-lambda/engines/sast/rules/auth/weak-cryptography.ts
import type { RuleResult } from '../../index';
export function detectWeakCrypto(f:string,c:string,ext:string):RuleResult[]{
  if(!['.ts','.js','.py','.java','.rb','.php','.go'].includes(ext))return[];
  const r:RuleResult[]=[];
  const P=[
    {re:/createHash\s*\(\s*['"`](?:md5|sha1)['"`]\s*\)/gi,t:'Weak Hash Algorithm (MD5/SHA1)',d:'MD5 and SHA1 are cryptographically broken and should not be used for security purposes.'},
    {re:/(?:Cipher|cipher)\.(?:DES|RC4|RC2|Blowfish)\b/gi,t:'Weak Cipher Algorithm (DES/RC4)',d:'DES, RC4, and RC2 are deprecated ciphers vulnerable to attacks.'},
    {re:/createCipheriv\s*\(\s*['"`](?:des|rc4|rc2|des-ede)\b/gi,t:'Weak Cipher in createCipheriv',d:'Using deprecated cipher algorithm.'},
    {re:/Math\.random\s*\(\s*\)[^)]{0,50}(?:token|secret|key|password|session|id|nonce)/gi,t:'Math.random() Used for Security Token',d:'Math.random() is not cryptographically secure. Use crypto.randomBytes() or crypto.randomUUID().'},
    {re:/hashlib\.(?:md5|sha1)\s*\(/gi,t:'Weak Hash (MD5/SHA1) in Python',d:'Use SHA-256 or stronger.'},
    {re:/AES\.(?:MODE_ECB|new\s*\([^)]+MODE_ECB)/gi,t:'AES ECB Mode (Insecure)',d:'ECB mode does not provide semantic security. Use CBC, GCM, or CTR mode.'},
  ];
  for(const{re,t,d}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`${d} at ${f}:${l}`,severity:'high',ruleId:'SAST-CRYPTO-001',cweIds:['CWE-327'],cvssScore:7.5,lineStart:l,remediation:'Use strong, modern cryptographic algorithms: SHA-256/512 for hashing, AES-256-GCM for encryption, crypto.randomBytes(32) for tokens.',references:['https://owasp.org/www-community/vulnerabilities/Use_of_a_Broken_or_Risky_Cryptographic_Algorithm','https://cwe.mitre.org/data/definitions/327.html']});if(r.length>=10)return r;}}
  return r;
}
