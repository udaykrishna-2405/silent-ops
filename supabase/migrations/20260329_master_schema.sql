-- =============================================================
-- SilentOps Master Schema Migration
-- Version: 2026-03-29
-- Apply this in Supabase SQL Editor (Studio > SQL Editor)
-- =============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================
-- ENUMS
-- =============================================================
DO $$ BEGIN
  CREATE TYPE public.member_role AS ENUM ('owner','admin','security_lead','developer','viewer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.project_type AS ENUM ('web','api','mobile','library','cli','infrastructure');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.source_type AS ENUM (
    'github_repo','gitlab_repo','bitbucket_repo','azure_devops',
    'public_git_url','zip_upload','target_url','openapi_url','local_agent'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.scan_status AS ENUM ('queued','running','completed','failed','cancelled','timeout');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.scan_trigger AS ENUM ('manual','scheduled','webhook_push','webhook_pr','api');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.severity_level AS ENUM ('critical','high','medium','low','info');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.finding_status AS ENUM ('open','in_progress','resolved','accepted_risk','false_positive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.finding_category AS ENUM (
    'sast','secrets','sca','iac','dast','api','e2e','performance','visual','accessibility','mutation','contract'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================
-- PROFILES (extends Supabase auth.users)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL DEFAULT '',
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Backfill email if column was added to existing table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles' AND column_name='email'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN email TEXT NOT NULL DEFAULT '';
  END IF;
END $$;

-- =============================================================
-- ORGANIZATIONS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','team','business','enterprise')),
  allowed_domains TEXT[],
  created_by UUID REFERENCES public.profiles(id),
  -- Legacy fields kept for compatibility
  code TEXT UNIQUE,
  type TEXT DEFAULT 'team',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- ORGANIZATION MEMBERS + RBAC
-- =============================================================
CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL DEFAULT 'developer',
  invited_by UUID REFERENCES public.profiles(id),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  -- Legacy compat
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organization_id, user_id)
);

-- =============================================================
-- INVITES
-- =============================================================
CREATE TABLE IF NOT EXISTS public.invites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.member_role NOT NULL DEFAULT 'developer',
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by UUID REFERENCES public.profiles(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '48 hours',
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- PROJECTS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  type public.project_type NOT NULL DEFAULT 'web',
  risk_score INTEGER DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
  default_branch TEXT DEFAULT 'main',
  scan_config JSONB DEFAULT '{}',
  notification_config JSONB DEFAULT '{}',
  is_archived BOOLEAN DEFAULT FALSE,
  -- Legacy compat
  repository_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT project_owner_check CHECK (
    (organization_id IS NOT NULL) OR (user_id IS NOT NULL)
  )
);

-- =============================================================
-- CODE SOURCES
-- =============================================================
CREATE TABLE IF NOT EXISTS public.code_sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  type public.source_type NOT NULL,
  -- Git sources
  repo_full_name TEXT,
  repo_url TEXT,
  default_branch TEXT,
  webhook_id TEXT,
  installation_id TEXT,
  -- URL sources
  target_url TEXT,
  domain_verified BOOLEAN DEFAULT FALSE,
  domain_verify_token TEXT,
  domain_verified_at TIMESTAMPTZ,
  -- Upload sources
  s3_key TEXT,
  -- OAuth tokens (encrypted with AES-256-GCM)
  access_token_encrypted TEXT,
  refresh_token_encrypted TEXT,
  token_expires_at TIMESTAMPTZ,
  -- Metadata
  last_scanned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- SCANS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.scans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  source_id UUID REFERENCES public.code_sources(id),
  triggered_by UUID REFERENCES public.profiles(id),
  trigger public.scan_trigger NOT NULL DEFAULT 'manual',
  status public.scan_status NOT NULL DEFAULT 'queued',
  scan_types TEXT[] NOT NULL DEFAULT ARRAY['sast'],
  -- Git context
  branch TEXT,
  commit_sha TEXT,
  pr_number INTEGER,
  -- Job tracking
  job_id TEXT,
  worker_id TEXT,
  -- Timing
  queued_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  -- Results summary
  finding_counts JSONB DEFAULT '{"critical":0,"high":0,"medium":0,"low":0,"info":0}',
  risk_score_delta INTEGER,
  -- Error info
  error_message TEXT,
  error_details JSONB,
  -- Legacy compat
  type TEXT,
  result_summary JSONB,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- FINDINGS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.findings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  scan_id UUID NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  -- Classification
  category public.finding_category NOT NULL DEFAULT 'sast',
  severity public.severity_level NOT NULL,
  status public.finding_status NOT NULL DEFAULT 'open',
  -- Identity (for deduplication)
  fingerprint TEXT NOT NULL,
  -- Details
  title TEXT NOT NULL,
  description TEXT,
  rule_id TEXT,
  cwe_ids TEXT[],
  cvss_score DECIMAL(3,1),
  cve_id TEXT,
  -- Location
  file_path TEXT,
  line_start INTEGER,
  line_end INTEGER,
  code_snippet TEXT,
  -- URL/DAST findings
  url TEXT,
  parameter TEXT,
  http_method TEXT,
  -- Remediation
  remediation TEXT,
  references TEXT[],
  -- Triage
  assigned_to UUID REFERENCES public.profiles(id),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES public.profiles(id),
  -- Deduplication
  first_seen_scan_id UUID REFERENCES public.scans(id),
  last_seen_scan_id UUID REFERENCES public.scans(id),
  occurrence_count INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Deduplication index
CREATE UNIQUE INDEX IF NOT EXISTS findings_fingerprint_project
  ON public.findings(project_id, fingerprint);

-- =============================================================
-- FINDING COMMENTS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.finding_comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  finding_id UUID NOT NULL REFERENCES public.findings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- API KEYS (for CI/CD programmatic access)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.api_keys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT ARRAY['scan:create','scan:read'],
  last_used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- AUDIT LOGS (immutable — no updates or deletes)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES public.organizations(id),
  user_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id UUID,
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  -- Legacy compat
  target_resource TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- SCAN SCHEDULES
-- =============================================================
CREATE TABLE IF NOT EXISTS public.scan_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  scan_types TEXT[] NOT NULL,
  cron_expression TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  is_active BOOLEAN DEFAULT TRUE,
  eventbridge_rule_name TEXT,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- INTEGRATIONS
-- =============================================================
CREATE TABLE IF NOT EXISTS public.integrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- LEGACY TABLES (kept for backward compat, will migrate data)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.api_tests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  method TEXT NOT NULL,
  endpoint_url TEXT NOT NULL DEFAULT '',
  url TEXT,
  status TEXT DEFAULT 'pending',
  headers JSONB,
  body TEXT,
  expected_status INT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- ROW LEVEL SECURITY
-- =============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.code_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finding_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_tests ENABLE ROW LEVEL SECURITY;

-- =============================================================
-- HELPER FUNCTIONS (SECURITY DEFINER avoids RLS recursion)
-- =============================================================
CREATE OR REPLACE FUNCTION public.is_org_member(org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = org_id AND user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.get_org_role(org_id UUID)
RETURNS public.member_role AS $$
  SELECT role FROM public.organization_members
  WHERE organization_id = org_id AND user_id = auth.uid()
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.can_write_org(org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND role IN ('owner','admin')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- =============================================================
-- RLS POLICIES
-- =============================================================

-- Drop old policies to replace them cleanly
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_insert" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_update" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- Organizations
DROP POLICY IF EXISTS "orgs_select" ON public.organizations;
DROP POLICY IF EXISTS "orgs_insert" ON public.organizations;
DROP POLICY IF EXISTS "orgs_update" ON public.organizations;
DROP POLICY IF EXISTS "Members can view orgs" ON public.organizations;
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;

CREATE POLICY "orgs_select" ON public.organizations
  FOR SELECT USING (public.is_org_member(id));
CREATE POLICY "orgs_insert" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "orgs_update" ON public.organizations
  FOR UPDATE USING (public.can_write_org(id));

-- Organization Members
DROP POLICY IF EXISTS "members_select" ON public.organization_members;
DROP POLICY IF EXISTS "members_insert" ON public.organization_members;
DROP POLICY IF EXISTS "members_delete" ON public.organization_members;
DROP POLICY IF EXISTS "Members can view members" ON public.organization_members;

CREATE POLICY "members_select" ON public.organization_members
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY "members_insert" ON public.organization_members
  FOR INSERT WITH CHECK (public.can_write_org(organization_id) OR auth.uid() IS NOT NULL);
CREATE POLICY "members_delete" ON public.organization_members
  FOR DELETE USING (public.can_write_org(organization_id));

-- Invites
DROP POLICY IF EXISTS "invites_select" ON public.invites;
DROP POLICY IF EXISTS "invites_insert" ON public.invites;

CREATE POLICY "invites_select" ON public.invites
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY "invites_insert" ON public.invites
  FOR INSERT WITH CHECK (public.can_write_org(organization_id));

-- Projects
DROP POLICY IF EXISTS "projects_select" ON public.projects;
DROP POLICY IF EXISTS "projects_insert" ON public.projects;
DROP POLICY IF EXISTS "projects_update" ON public.projects;
DROP POLICY IF EXISTS "Members can view projects" ON public.projects;

CREATE POLICY "projects_select" ON public.projects
  FOR SELECT USING (
    (user_id = auth.uid()) OR
    (organization_id IS NOT NULL AND public.is_org_member(organization_id))
  );
CREATE POLICY "projects_insert" ON public.projects
  FOR INSERT WITH CHECK (
    (user_id = auth.uid() AND organization_id IS NULL) OR
    (organization_id IS NOT NULL AND public.can_write_org(organization_id))
  );
CREATE POLICY "projects_update" ON public.projects
  FOR UPDATE USING (
    (user_id = auth.uid()) OR public.can_write_org(organization_id)
  );
CREATE POLICY "projects_delete" ON public.projects
  FOR DELETE USING (
    (user_id = auth.uid()) OR public.can_write_org(organization_id)
  );

-- Code Sources
CREATE POLICY "code_sources_select" ON public.code_sources
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "code_sources_insert" ON public.code_sources
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );
CREATE POLICY "code_sources_delete" ON public.code_sources
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );

-- Scans
DROP POLICY IF EXISTS "scans_select" ON public.scans;

CREATE POLICY "scans_select" ON public.scans
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "scans_insert" ON public.scans
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "scans_update" ON public.scans
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );

-- Findings
DROP POLICY IF EXISTS "findings_select" ON public.findings;

CREATE POLICY "findings_select" ON public.findings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "findings_update" ON public.findings
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );

-- Finding Comments
CREATE POLICY "comments_select" ON public.finding_comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.findings f
      JOIN public.projects p ON p.id = f.project_id
      WHERE f.id = finding_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "comments_insert" ON public.finding_comments
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- API Keys
CREATE POLICY "api_keys_select" ON public.api_keys
  FOR SELECT USING (
    (user_id = auth.uid()) OR
    (organization_id IS NOT NULL AND public.is_org_member(organization_id))
  );
CREATE POLICY "api_keys_insert" ON public.api_keys
  FOR INSERT WITH CHECK (
    (user_id = auth.uid()) OR
    (organization_id IS NOT NULL AND public.can_write_org(organization_id))
  );
CREATE POLICY "api_keys_delete" ON public.api_keys
  FOR DELETE USING (
    (user_id = auth.uid()) OR public.can_write_org(organization_id)
  );

-- Audit Logs (read-only, no update or delete policy)
DROP POLICY IF EXISTS "audit_select" ON public.audit_logs;

CREATE POLICY "audit_select" ON public.audit_logs
  FOR SELECT USING (
    (user_id = auth.uid()) OR
    (organization_id IS NOT NULL AND public.is_org_member(organization_id))
  );
CREATE POLICY "audit_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
-- NO UPDATE or DELETE policies = immutable

-- Scan Schedules
CREATE POLICY "schedules_select" ON public.scan_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "schedules_insert" ON public.scan_schedules
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );
CREATE POLICY "schedules_update" ON public.scan_schedules
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );
CREATE POLICY "schedules_delete" ON public.scan_schedules
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );

-- Integrations
CREATE POLICY "integrations_select" ON public.integrations
  FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY "integrations_insert" ON public.integrations
  FOR INSERT WITH CHECK (public.can_write_org(organization_id));
CREATE POLICY "integrations_update" ON public.integrations
  FOR UPDATE USING (public.can_write_org(organization_id));
CREATE POLICY "integrations_delete" ON public.integrations
  FOR DELETE USING (public.can_write_org(organization_id));

-- API Tests (legacy)
CREATE POLICY "api_tests_select" ON public.api_tests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "api_tests_insert" ON public.api_tests
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );

-- =============================================================
-- INDEXES
-- =============================================================
CREATE INDEX IF NOT EXISTS idx_scans_project_id ON public.scans(project_id);
CREATE INDEX IF NOT EXISTS idx_scans_status ON public.scans(status);
CREATE INDEX IF NOT EXISTS idx_scans_created_at ON public.scans(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findings_project_id ON public.findings(project_id);
CREATE INDEX IF NOT EXISTS idx_findings_scan_id ON public.findings(scan_id);
CREATE INDEX IF NOT EXISTS idx_findings_severity ON public.findings(severity);
CREATE INDEX IF NOT EXISTS idx_findings_status ON public.findings(status);
CREATE INDEX IF NOT EXISTS idx_findings_category ON public.findings(category);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON public.audit_logs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_org ON public.organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_code_sources_project ON public.code_sources(project_id);

-- =============================================================
-- HANDLE NEW USER TRIGGER
-- =============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
        updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- =============================================================
-- CREATE ORG WITH OWNER (SECURITY DEFINER — bypasses RLS)
-- =============================================================
CREATE OR REPLACE FUNCTION public.create_org_with_owner(
  p_name TEXT,
  p_slug TEXT,
  p_code TEXT DEFAULT NULL,
  p_type TEXT DEFAULT 'team'
)
RETURNS UUID AS $$
DECLARE
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Ensure unique slug
  v_slug := p_slug;
  WHILE EXISTS (SELECT 1 FROM public.organizations WHERE slug = v_slug) LOOP
    v_slug := p_slug || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4);
  END LOOP;

  INSERT INTO public.organizations (name, slug, code, type, created_by)
  VALUES (p_name, v_slug, p_code, p_type, auth.uid())
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_org_id, auth.uid(), 'owner');

  RETURN v_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
