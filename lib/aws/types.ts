// lib/aws/types.ts
// Shared types for AWS SQS + S3 payloads

export interface ScanJobPayload {
  scanId: string;
  projectId: string;
  orgId: string;
  sourceType: 'github' | 'url' | 'zip';
  sourceConfig: GitHubSourceConfig | UrlSourceConfig | ZipSourceConfig;
  enabledEngines: string[];
  scanConfig: ScanEngineConfig;
}

export interface GitHubSourceConfig {
  repoFullName: string;
  branch: string;
  accessTokenEncrypted: string;
  githubConnectionId: string;
}

export interface UrlSourceConfig {
  targetUrl: string;
}

export interface ZipSourceConfig {
  s3Key: string;
}

export interface ScanEngineConfig {
  targetUrl?: string;
  // SAST
  sastSeverityThreshold?: 'critical' | 'high' | 'medium' | 'low';
  sastExcludePaths?: string[];
  sastRuleCategories?: string[];
  // Secrets
  includeGitHistory?: boolean;
  customSecretPatterns?: string[];
  // SCA
  scaSeverityThreshold?: number; // CVSS min 0-10
  licensePolicy?: { allowed?: string[]; blocked?: string[] };
  includeDevDependencies?: boolean;
  // DAST
  dastMode?: 'passive' | 'active';
  dastAuth?: { type: 'none' | 'bearer' | 'cookie'; value?: string };
  crawlDepth?: number;
  // Performance
  loadTestVirtualUsers?: number;
  loadTestDuration?: number; // seconds
  loadTestP95Threshold?: number; // ms
  loadTestErrorThreshold?: number; // %
  stressTestMaxUsers?: number;
  spikeTestBaseUsers?: number;
  spikeTestSpikeUsers?: number;
  soakTestUsers?: number;
  soakTestDuration?: number;
  // Accessibility
  wcagLevel?: 'A' | 'AA' | 'AAA';
  // E2E
  e2eFlowIds?: string[];
  // Mobile
  mobileDevices?: string[];
  // Compliance
  complianceStandards?: string[];
  // Quality gate
  qualityGateCriticalMax?: number;
  // Fuzz
  fuzzIntensity?: 'low' | 'medium' | 'high';
  // Baseline comparison
  baselineScanId?: string;
}

export interface FindingPayload {
  scanId: string;
  projectId: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  description?: string;
  ruleId?: string;
  cweIds?: string[];
  cvssScore?: number;
  cveId?: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  codeSnippet?: string;
  url?: string;
  parameter?: string;
  httpMethod?: string;
  remediation?: string;
  references?: string[];
  fingerprint: string;
  engineName: string;
}
