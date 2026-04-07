// scan-lambda/types.ts
// Shared types for the Lambda scan executor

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
  sastSeverityThreshold?: string;
  sastExcludePaths?: string[];
  sastRuleCategories?: string[];
  includeGitHistory?: boolean;
  scaSeverityThreshold?: number;
  licensePolicy?: { allowed?: string[]; blocked?: string[] };
  includeDevDependencies?: boolean;
  dastMode?: 'passive' | 'active';
  dastAuth?: { type: 'none' | 'bearer' | 'cookie'; value?: string };
  crawlDepth?: number;
  loadTestVirtualUsers?: number;
  loadTestDuration?: number;
  loadTestP95Threshold?: number;
  loadTestErrorThreshold?: number;
  stressTestMaxUsers?: number;
  spikeTestBaseUsers?: number;
  spikeTestSpikeUsers?: number;
  soakTestUsers?: number;
  soakTestDuration?: number;
  wcagLevel?: 'A' | 'AA' | 'AAA';
  e2eFlowIds?: string[];
  mobileDevices?: string[];
  complianceStandards?: string[];
  qualityGateCriticalMax?: number;
  fuzzIntensity?: 'low' | 'medium' | 'high';
  baselineScanId?: string;
  [key: string]: any;
}

export interface ScanContext {
  scanId: string;
  projectId: string;
  orgId: string;
  scanDir: string;         // e.g. /tmp/{scanId}/
  targetUrl?: string;
  config: ScanEngineConfig;
  languages: string[];
  frameworks: string[];
  files: FileInfo[];
  packageManifests: PackageManifests;
}

export interface FileInfo {
  path: string;        // relative to scanDir
  absolutePath: string;
  size: number;
  extension: string;
  language?: string;
}

export interface PackageManifests {
  npm?: NpmManifest;
  npmLock?: any;
  yarnLock?: string;
  python?: string[];    // requirements.txt lines
  pipfile?: string;
  pyproject?: string;
  maven?: string;
  gradle?: string;
  goMod?: string;
  gemfile?: string;
  cargo?: string;
  composer?: any;
}

export interface NpmManifest {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
  engines?: Record<string, string>;
}

export interface Finding {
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

export interface FetchResult {
  totalFiles: number;
  totalBytes: number;
  languages: string[];
  frameworks: string[];
  files: FileInfo[];
  packageManifests: PackageManifests;
}

export interface Engine {
  name: string;
  displayName: string;
  run(context: ScanContext): AsyncGenerator<Finding>;
}

export interface MetricSnapshot {
  timestamp: number;
  responseTime: number;
  statusCode: number;
  responseSize: number;
  error?: string;
}

export interface AggregatedMetrics {
  total: number;
  errors: number;
  errorRate: number;
  avg: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  throughput: number; // req/s
  apdex: number;
}
