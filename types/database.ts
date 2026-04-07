export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

// ─── Enum types ───────────────────────────────────────────────
export type MemberRole = 'owner' | 'admin' | 'security_lead' | 'developer' | 'viewer'
export type ProjectType = 'web' | 'api' | 'mobile' | 'library' | 'cli' | 'infrastructure'
export type SourceType =
  | 'github_repo' | 'gitlab_repo' | 'bitbucket_repo' | 'azure_devops'
  | 'public_git_url' | 'zip_upload' | 'target_url' | 'openapi_url' | 'local_agent'
export type ScanStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timeout'
export type ScanTrigger = 'manual' | 'scheduled' | 'webhook_push' | 'webhook_pr' | 'api'
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low' | 'info'
export type FindingStatus = 'open' | 'in_progress' | 'resolved' | 'accepted_risk' | 'false_positive'
export type FindingCategory =
  | 'sast' | 'secrets' | 'sca' | 'iac' | 'dast' | 'api'
  | 'e2e' | 'performance' | 'visual' | 'accessibility' | 'mutation' | 'contract'
export type OrgPlan = 'free' | 'pro' | 'team' | 'business' | 'enterprise'

// ─── Table row types ───────────────────────────────────────────
export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  logo_url: string | null
  plan: OrgPlan
  allowed_domains: string[] | null
  created_by: string | null
  code: string | null
  type: string | null
  created_at: string
  updated_at: string
}

export interface OrganizationMember {
  id: string
  organization_id: string
  user_id: string
  role: MemberRole
  invited_by: string | null
  joined_at: string
  created_at: string
}

export interface Invite {
  id: string
  organization_id: string
  email: string
  role: MemberRole
  token: string
  invited_by: string | null
  expires_at: string
  accepted_at: string | null
  created_at: string
}

export interface Project {
  id: string
  organization_id: string | null
  user_id: string | null
  name: string
  description: string | null
  type: ProjectType
  risk_score: number
  default_branch: string | null
  scan_config: Json
  notification_config: Json
  is_archived: boolean
  repository_url: string | null
  created_at: string
  updated_at: string
}

export interface CodeSource {
  id: string
  project_id: string
  type: SourceType
  repo_full_name: string | null
  repo_url: string | null
  default_branch: string | null
  webhook_id: string | null
  installation_id: string | null
  target_url: string | null
  domain_verified: boolean
  domain_verify_token: string | null
  domain_verified_at: string | null
  s3_key: string | null
  access_token_encrypted: string | null
  refresh_token_encrypted: string | null
  token_expires_at: string | null
  last_scanned_at: string | null
  created_at: string
}

export interface Scan {
  id: string
  project_id: string
  source_id: string | null
  triggered_by: string | null
  trigger: ScanTrigger
  status: ScanStatus
  scan_types: string[]
  branch: string | null
  commit_sha: string | null
  pr_number: number | null
  job_id: string | null
  worker_id: string | null
  queued_at: string
  started_at: string | null
  completed_at: string | null
  duration_seconds: number | null
  finding_counts: {
    critical: number
    high: number
    medium: number
    low: number
    info: number
  }
  risk_score_delta: number | null
  error_message: string | null
  error_details: Json | null
  type: string | null
  result_summary: Json | null
  created_by: string | null
  created_at: string
}

export interface Finding {
  id: string
  project_id: string
  scan_id: string
  category: FindingCategory
  severity: SeverityLevel
  status: FindingStatus
  fingerprint: string
  title: string
  description: string | null
  rule_id: string | null
  cwe_ids: string[] | null
  cvss_score: number | null
  cve_id: string | null
  file_path: string | null
  line_start: number | null
  line_end: number | null
  code_snippet: string | null
  url: string | null
  parameter: string | null
  http_method: string | null
  remediation: string | null
  references: string[] | null
  assigned_to: string | null
  resolved_at: string | null
  resolved_by: string | null
  first_seen_scan_id: string | null
  last_seen_scan_id: string | null
  occurrence_count: number
  created_at: string
  updated_at: string
}

export interface FindingComment {
  id: string
  finding_id: string
  user_id: string
  body: string
  created_at: string
}

export interface ApiKey {
  id: string
  organization_id: string | null
  user_id: string | null
  name: string
  key_hash: string
  key_prefix: string
  scopes: string[]
  last_used_at: string | null
  expires_at: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  organization_id: string | null
  user_id: string | null
  action: string
  resource_type: string | null
  resource_id: string | null
  metadata: Json
  ip_address: string | null
  user_agent: string | null
  target_resource: string | null
  details: Json | null
  created_at: string
}

export interface ScanSchedule {
  id: string
  project_id: string
  scan_types: string[]
  cron_expression: string
  timezone: string
  is_active: boolean
  eventbridge_rule_name: string | null
  last_run_at: string | null
  next_run_at: string | null
  created_by: string | null
  created_at: string
}

export interface Integration {
  id: string
  organization_id: string
  type: string
  config: Json
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

// ─── Computed / API response types ────────────────────────────
export interface FindingCounts {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

export interface ProjectWithStats extends Project {
  scans?: { count: number }[]
  findings?: { count: number }[]
  open_findings?: number
  last_scan_at?: string | null
}

export interface ScanWithProject extends Scan {
  projects?: Pick<Project, 'id' | 'name' | 'organization_id'> | null
  findings_count?: number
}

export interface FindingWithDetails extends Finding {
  projects?: Pick<Project, 'id' | 'name'> | null
  scans?: Pick<Scan, 'id' | 'status' | 'scan_types'> | null
  assigned_profile?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null
  comments?: FindingComment[]
}

export interface OrganizationWithRole extends Organization {
  role: MemberRole
}

export interface MemberWithProfile extends OrganizationMember {
  profiles?: Pick<Profile, 'id' | 'email' | 'full_name' | 'avatar_url'> | null
}

// ─── Dashboard types ───────────────────────────────────────────
export interface DashboardStats {
  totalProjects: number
  activeScans: number
  totalVulnerabilities: number
  securityScore: number
  riskScore?: number
  activity: ActivityItem[]
  trends: TrendPoint[]
  severityBreakdown?: FindingCounts
  coveragePercent?: number
  mttrDays?: number
}

export interface ActivityItem {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  user: string
  action: string
  target: string
  time: string
}

export interface TrendPoint {
  date: string
  critical: number
  high: number
  medium: number
  low: number
}
