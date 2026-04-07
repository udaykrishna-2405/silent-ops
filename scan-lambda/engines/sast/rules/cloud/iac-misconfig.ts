// scan-lambda/engines/sast/rules/cloud/iac-misconfig.ts
import type { RuleResult } from '../../index';
export function detectIaCMisconfig(f:string,c:string,ext:string):RuleResult[]{
  if(!['.tf','.yaml','.yml'].includes(ext))return[];
  const r:RuleResult[]=[];
  const isTF=ext==='.tf';
  const isK8s=/kind:\s*(?:Deployment|Pod|DaemonSet)/.test(c);

  if(isTF){
    const P=[
      {re:/acl\s*=\s*["']public-read["']/g,t:'S3 Bucket with Public Read ACL',sv:'critical' as const},
      {re:/storage_encrypted\s*=\s*false/g,t:'RDS Instance Unencrypted',sv:'high' as const},
      {re:/publicly_accessible\s*=\s*true/g,t:'RDS Instance Publicly Accessible',sv:'critical' as const},
      {re:/actions\s*=\s*\[\s*["']\*["']\s*\]/g,t:'IAM Policy Wildcard Actions',sv:'high' as const},
      {re:/cidr_blocks\s*=\s*\[\s*["']0\.0\.0\.0\/0["']\s*\]/g,t:'Security Group Open to All IPs (0.0.0.0/0)',sv:'high' as const},
      {re:/enable_logging\s*=\s*false/g,t:'S3/CloudTrail Logging Disabled',sv:'high' as const},
    ];
    for(const{re,t,sv}of P){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`IaC misconfiguration in ${f}:${l}.`,severity:sv,ruleId:'SAST-IAC-001',cweIds:['CWE-732'],cvssScore:sv==='critical'?9.1:7.5,lineStart:l,remediation:'Apply principle of least privilege. Enable encryption and logging on all storage. Restrict network access to specific IP ranges.',references:['https://registry.terraform.io/providers/hashicorp/aws/latest/docs']});if(r.length>=10)return r;}}
  }

  if(isK8s){
    const K=[
      {re:/privileged:\s*true/g,t:'Kubernetes: Privileged Container',sv:'critical' as const},
      {re:/runAsRoot:\s*true/g,t:'Kubernetes: Container Running as Root',sv:'high' as const},
      {re:/hostPID:\s*true/g,t:'Kubernetes: Host PID Namespace Shared',sv:'high' as const},
      {re:/hostNetwork:\s*true/g,t:'Kubernetes: Host Network Used',sv:'high' as const},
    ];
    for(const{re,t,sv}of K){re.lastIndex=0;let m:RegExpExecArray|null;while((m=re.exec(c))!==null){const l=c.slice(0,m.index).split('\n').length;r.push({title:t,description:`Kubernetes security misconfiguration in ${f}:${l}.`,severity:sv,ruleId:'SAST-K8S-001',cweIds:['CWE-250'],cvssScore:sv==='critical'?9.1:8.1,lineStart:l,remediation:'Avoid privileged containers. Run as non-root user. Limit host namespace sharing.',references:['https://kubernetes.io/docs/concepts/security/pod-security-standards/']});if(r.length>=10)return r;}}
  }
  return r;
}
