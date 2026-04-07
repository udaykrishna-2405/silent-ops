// scan-lambda/engines/cloud-tester/index.ts
// Cloud Security Testing Engine — IaC misconfiguration & cloud security posture
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

// ---------------------------------------------------------------------------
// Terraform checks (HCL pattern matching)
// ---------------------------------------------------------------------------
interface TFCheck {
  ruleId: string;
  title: string;
  pattern: RegExp;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  description: string;
  remediation: string;
  ref: string;
}

const TERRAFORM_CHECKS: TFCheck[] = [
  {
    ruleId: 'CLOUD-TF-S3-PUBLIC',
    title: 'AWS S3 Bucket Configured as Public',
    pattern: /acl\s*=\s*["']public-read(-write)?["']/,
    severity: 'critical',
    description: 'S3 bucket is configured with public ACL. Public buckets have been responsible for countless data breaches (Capital One, Facebook, etc.).',
    remediation: 'Set acl = "private". Use bucket policies for controlled access. Enable S3 Block Public Access at the account level.',
    ref: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html',
  },
  {
    ruleId: 'CLOUD-TF-SG-WORLD',
    title: 'Security Group Open to World (0.0.0.0/0)',
    pattern: /cidr_blocks\s*=\s*\["0\.0\.0\.0\/0"\]/,
    severity: 'high',
    description: 'A Security Group rule allows inbound traffic from any IP (0.0.0.0/0). This exposes services to the entire internet.',
    remediation: 'Restrict cidr_blocks to known IP ranges. Use VPNs or bastion hosts for administrative access.',
    ref: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_SecurityGroups.html',
  },
  {
    ruleId: 'CLOUD-TF-RDS-PUBLIC',
    title: 'RDS Database Instance Publicly Accessible',
    pattern: /publicly_accessible\s*=\s*true/,
    severity: 'critical',
    description: 'An RDS database instance has publicly_accessible = true, exposing the database endpoint to the internet.',
    remediation: 'Set publicly_accessible = false. Place databases in private subnets. Access via application servers or VPN only.',
    ref: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html',
  },
  {
    ruleId: 'CLOUD-TF-NO-ENCRYPTION',
    title: 'Storage Resource Without Encryption at Rest',
    pattern: /resource\s+"aws_(s3_bucket|ebs_volume|rds_cluster|dynamodb_table|elasticache_replication_group)"[^{]*\{(?:(?!encrypt|kms_key).)*\}/s,
    severity: 'high',
    description: 'A cloud storage resource is defined without encryption configuration. Unencrypted data at rest violates PCI-DSS, HIPAA, and SOC 2 requirements.',
    remediation: 'Enable server-side encryption: set server_side_encryption_configuration, encrypted = true, or storage_encrypted = true.',
    ref: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/serv-side-encryption.html',
  },
  {
    ruleId: 'CLOUD-TF-LOGGING-DISABLED',
    title: 'CloudTrail / Access Logging Not Enabled',
    pattern: /enable_log_file_validation\s*=\s*false|logging\s*\{[^}]*enabled\s*=\s*false/s,
    severity: 'medium',
    description: 'Audit logging (CloudTrail or access logging) is explicitly disabled. Without logs, security incidents cannot be detected or investigated.',
    remediation: 'Set enable_log_file_validation = true for CloudTrail. Enable access_logs on load balancers and S3.',
    ref: 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-enabling.html',
  },
  {
    ruleId: 'CLOUD-TF-MFA-DELETE',
    title: 'S3 Bucket Without MFA Delete Protection',
    pattern: /resource\s+"aws_s3_bucket"[^{]*\{(?:(?!mfa_delete).)*\}/s,
    severity: 'medium',
    description: 'S3 bucket does not have MFA Delete enabled. Without MFA Delete, a compromised set of credentials can permanently delete versioned objects.',
    remediation: 'Enable MFA Delete on S3 buckets containing sensitive or critical data.',
    ref: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/MultiFactorAuthenticationDelete.html',
  },
];

// ---------------------------------------------------------------------------
// Docker / Kubernetes checks
// ---------------------------------------------------------------------------
const DOCKER_CHECKS: Array<{ pattern: RegExp; ruleId: string; title: string; severity: 'critical' | 'high' | 'medium' | 'low'; description: string; remediation: string }> = [
  {
    pattern: /FROM\s+\w+:latest\b/,
    ruleId: 'CLOUD-DOCKER-LATEST',
    title: 'Docker Image Pinned to "latest" Tag',
    severity: 'medium',
    description: 'Dockerfile uses the :latest tag which is not reproducible. Latest can change unexpectedly, breaking deployments or introducing vulnerabilities.',
    remediation: 'Pin to a specific digest: FROM node:20.11.0-alpine3.19@sha256:<hash>',
  },
  {
    pattern: /^USER\s+root\s*$/m,
    ruleId: 'CLOUD-DOCKER-ROOT',
    title: 'Container Runs as Root User',
    severity: 'high',
    description: 'The Dockerfile sets USER root or does not specify a non-root user. Containers running as root pose a privilege escalation risk if the container is compromised.',
    remediation: 'Add: RUN addgroup -S appgroup && adduser -S appuser -G appgroup\nUSER appuser',
  },
  {
    pattern: /ADD\s+/,
    ruleId: 'CLOUD-DOCKER-ADD',
    title: 'Dockerfile Uses ADD Instead of COPY',
    severity: 'low',
    description: 'ADD has implicit behavior (auto-extracts tarballs, supports URLs) that can be surprising and dangerous. COPY is explicit and preferred.',
    remediation: 'Replace ADD with COPY for copying local files. Use wget/curl explicitly for remote resources.',
  },
];

const K8S_CHECKS: Array<{ pattern: RegExp; ruleId: string; title: string; severity: 'critical' | 'high' | 'medium' | 'low'; description: string; remediation: string }> = [
  {
    pattern: /privileged:\s*true/,
    ruleId: 'CLOUD-K8S-PRIVILEGED',
    title: 'Kubernetes Pod Running in Privileged Mode',
    severity: 'critical',
    description: 'A Kubernetes Pod is configured with securityContext.privileged: true. This effectively grants the container root access to the host node.',
    remediation: 'Remove privileged: true. Use specific capabilities with securityContext.capabilities.add instead.',
  },
  {
    pattern: /hostPID:\s*true|hostNetwork:\s*true|hostIPC:\s*true/,
    ruleId: 'CLOUD-K8S-HOST-NAMESPACES',
    title: 'Kubernetes Pod Sharing Host Namespaces',
    severity: 'high',
    description: 'Pod uses hostPID, hostNetwork, or hostIPC=true, sharing the host\'s network/process namespace. This breaks container isolation.',
    remediation: 'Set hostPID: false, hostNetwork: false, hostIPC: false in pod spec.',
  },
  {
    pattern: /allowPrivilegeEscalation:\s*true/,
    ruleId: 'CLOUD-K8S-PRIV-ESC',
    title: 'Kubernetes Allows Privilege Escalation',
    severity: 'high',
    description: 'securityContext.allowPrivilegeEscalation: true allows processes in the container to gain more privileges than the parent process.',
    remediation: 'Set allowPrivilegeEscalation: false in security context.',
  },
  {
    pattern: /readOnlyRootFilesystem:\s*false/,
    ruleId: 'CLOUD-K8S-WRITABLE-FS',
    title: 'Kubernetes Container With Writable Root Filesystem',
    severity: 'medium',
    description: 'The container\'s root filesystem is writable. Attackers who compromise the container can modify the filesystem, plant backdoors, or tamper with application binaries.',
    remediation: 'Set readOnlyRootFilesystem: true. Use emptyDir or PersistentVolumeClaims for writable paths.',
  },
];

export class CloudTesterEngine implements Engine {
  name = 'cloud_testing';
  displayName = 'Cloud Security & IaC Misconfiguration Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;

    // 1. Terraform (.tf) checks
    const tfFiles = readAllFiles(scanDir, ['.tf']);
    for (const file of tfFiles) {
      for (const check of TERRAFORM_CHECKS) {
        if (check.pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'cloud_testing',
            severity: check.severity,
            title: check.title,
            description: `${file.path}: ${check.description}`,
            ruleId: check.ruleId,
            filePath: file.path,
            remediation: check.remediation,
            references: [check.ref, 'https://www.checkov.io/', 'https://registry.terraform.io/providers/hashicorp/aws/'],
            fingerprint: makeFingerprint([projectId, 'cloud', check.ruleId, file.path]),
            engineName: this.name,
          };
        }
      }
    }

    // 2. Dockerfile checks
    const dockerfiles = readAllFiles(scanDir, []).filter(f =>
      /dockerfile/i.test(f.path) || f.path.endsWith('.dockerfile')
    );
    for (const file of dockerfiles) {
      for (const check of DOCKER_CHECKS) {
        if (check.pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'cloud_testing',
            severity: check.severity,
            title: check.title,
            description: `${file.path}: ${check.description}`,
            ruleId: check.ruleId,
            filePath: file.path,
            remediation: check.remediation,
            references: ['https://docs.docker.com/develop/develop-images/dockerfile_best-practices/', 'https://hadolint.github.io/hadolint/'],
            fingerprint: makeFingerprint([projectId, 'cloud', check.ruleId, file.path]),
            engineName: this.name,
          };
        }
      }
    }

    // 3. Kubernetes YAML checks
    const k8sFiles = readAllFiles(scanDir, ['.yaml', '.yml']).filter(f =>
      /apiVersion|kind:\s*(Deployment|Pod|DaemonSet|StatefulSet)/i.test(f.content)
    );
    for (const file of k8sFiles) {
      for (const check of K8S_CHECKS) {
        if (check.pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'cloud_testing',
            severity: check.severity,
            title: check.title,
            description: `${file.path}: ${check.description}`,
            ruleId: check.ruleId,
            filePath: file.path,
            remediation: check.remediation,
            references: ['https://kubernetes.io/docs/concepts/security/pod-security-standards/', 'https://kube-bench.io/'],
            fingerprint: makeFingerprint([projectId, 'cloud', check.ruleId, file.path]),
            engineName: this.name,
          };
        }
      }
    }

    // 4. AWS CDK / CloudFormation checks
    const cfFiles = readAllFiles(scanDir, ['.json', '.yaml', '.yml']).filter(f =>
      /AWSTemplateFormatVersion|"Type":\s*"AWS::/i.test(f.content)
    );
    for (const file of cfFiles) {
      // Check for hardcoded AWS credentials in CFN templates
      if (/AccessKeyId|SecretAccessKey/i.test(file.content) && /AKIA[0-9A-Z]{16}/i.test(file.content)) {
        yield {
          scanId, projectId, category: 'cloud_testing', severity: 'critical',
          title: 'AWS Access Key Hardcoded in CloudFormation Template',
          description: `${file.path} appears to contain hardcoded AWS Access Key IDs. These credentials should never be in templates or source control.`,
          ruleId: 'CLOUD-CF-HARDCODED-KEY', filePath: file.path,
          cweIds: ['CWE-798'], cvssScore: 10.0,
          remediation: 'Use IAM Roles instead of access keys. Reference Secrets Manager: !Sub "{{resolve:secretsmanager:MySecret:SecretString:accessKeyId}}"',
          references: ['https://docs.aws.amazon.com/secretsmanager/latest/userguide/cfn-example_reference-secret.html'],
          fingerprint: makeFingerprint([projectId, 'cloud', 'cf-hardcoded-key', file.path]),
          engineName: this.name,
        };
      }
    }

    // 5. GitHub Actions secrets leak check
    const ghActionsFiles = readAllFiles(scanDir, ['.yml', '.yaml']).filter(f =>
      f.path.includes('.github/workflows')
    );
    for (const file of ghActionsFiles) {
      // Check for exposed env vars (non-secrets references)
      if (/env:\s*\n\s+\w+:\s*\$\{\{[^}]+\}\}/i.test(file.content) === false &&
          /env:\s*\n\s+\w+:\s*['"]\w{20,}['"]/i.test(file.content)) {
        yield {
          scanId, projectId, category: 'cloud_testing', severity: 'high',
          title: 'Hardcoded Secret in GitHub Actions Workflow',
          description: file.path + ' may contain hardcoded secrets in the env: block instead of using ${{ secrets.SECRET_NAME }}.',
          ruleId: 'CLOUD-GHA-HARDCODED', filePath: file.path,
          cweIds: ['CWE-312'],
          remediation: 'Use GitHub Actions Secrets: ${{ secrets.MY_SECRET }}. Never hardcode tokens or passwords in workflow files.',
          references: ['https://docs.github.com/en/actions/security-guides/encrypted-secrets'],
          fingerprint: makeFingerprint([projectId, 'cloud', 'gha-hardcoded', file.path]),
          engineName: this.name,
        };
      }
    }
  }
}
