-- =============================================================
-- SilentOps — AWS + Realtime Schema Additions
-- Migration: 20260401_aws_realtime_schema.sql
-- Run AFTER 20260329_master_schema.sql
-- =============================================================

-- =============================================================
-- SCAN LOGS (real-time terminal stream)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.scan_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  scan_id UUID NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','success','warning','error','debug')),
  message TEXT NOT NULL,
  phase TEXT,
  metadata JSONB DEFAULT '{}'
);

ALTER TABLE public.scan_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "scan_logs_select" ON public.scan_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scans s
      JOIN public.projects p ON p.id = s.project_id
      WHERE s.id = scan_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "scan_logs_insert" ON public.scan_logs
  FOR INSERT WITH CHECK (true); -- Lambda uses service role

-- =============================================================
-- PERFORMANCE METRICS (live charts during load tests)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.performance_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  scan_id UUID NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  virtual_users INTEGER DEFAULT 0,
  requests_per_second DECIMAL(10,2) DEFAULT 0,
  avg_response_time DECIMAL(10,2) DEFAULT 0,
  p50_response_time DECIMAL(10,2) DEFAULT 0,
  p90_response_time DECIMAL(10,2) DEFAULT 0,
  p95_response_time DECIMAL(10,2) DEFAULT 0,
  p99_response_time DECIMAL(10,2) DEFAULT 0,
  error_rate DECIMAL(5,2) DEFAULT 0,
  active_connections INTEGER DEFAULT 0,
  throughput_bytes BIGINT DEFAULT 0
);

ALTER TABLE public.performance_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "perf_metrics_select" ON public.performance_metrics
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scans s
      JOIN public.projects p ON p.id = s.project_id
      WHERE s.id = scan_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "perf_metrics_insert" ON public.performance_metrics
  FOR INSERT WITH CHECK (true);

-- =============================================================
-- VULNERABILITY DATABASE (CVE/OSV data cache)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.vulnerability_database (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  package_name TEXT NOT NULL,
  ecosystem TEXT NOT NULL, -- npm, PyPI, Go, Maven, RubyGems, crates.io, Packagist
  vulnerable_versions TEXT, -- semver range string
  fixed_version TEXT,
  cve_id TEXT,
  osv_id TEXT,
  cvss_score DECIMAL(3,1),
  severity TEXT CHECK (severity IN ('critical','high','medium','low','info')),
  title TEXT NOT NULL,
  description TEXT,
  references TEXT[],
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(osv_id)
);

CREATE INDEX IF NOT EXISTS idx_vuln_db_package ON public.vulnerability_database(package_name, ecosystem);
CREATE INDEX IF NOT EXISTS idx_vuln_db_cve ON public.vulnerability_database(cve_id);

-- Public read (no auth needed for CVE lookup during lambda scans via service role)
ALTER TABLE public.vulnerability_database ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vuln_db_select" ON public.vulnerability_database
  FOR SELECT USING (true);

-- =============================================================
-- GITHUB CONNECTIONS (OAuth tokens per user/org)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.github_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  github_user_id TEXT NOT NULL,
  github_username TEXT NOT NULL,
  github_email TEXT,
  github_avatar_url TEXT,
  access_token_encrypted TEXT NOT NULL,
  scopes TEXT[] DEFAULT ARRAY['repo','read:org','read:user'],
  connected_at TIMESTAMPTZ DEFAULT NOW(),
  last_used_at TIMESTAMPTZ,
  UNIQUE(user_id, github_user_id)
);

ALTER TABLE public.github_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "github_connections_select" ON public.github_connections
  FOR SELECT USING (user_id = auth.uid() OR public.is_org_member(org_id));
CREATE POLICY "github_connections_insert" ON public.github_connections
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "github_connections_update" ON public.github_connections
  FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "github_connections_delete" ON public.github_connections
  FOR DELETE USING (user_id = auth.uid());

-- =============================================================
-- PROJECT SOURCES (connected repos per project)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.project_sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  github_connection_id UUID REFERENCES public.github_connections(id) ON DELETE SET NULL,
  repo_full_name TEXT NOT NULL, -- owner/repo
  default_branch TEXT NOT NULL DEFAULT 'main',
  selected_branch TEXT NOT NULL DEFAULT 'main',
  is_private BOOLEAN DEFAULT FALSE,
  primary_language TEXT,
  repo_description TEXT,
  stars_count INTEGER DEFAULT 0,
  last_connected_at TIMESTAMPTZ DEFAULT NOW(),
  last_synced_at TIMESTAMPTZ,
  UNIQUE(project_id, repo_full_name)
);

ALTER TABLE public.project_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "project_sources_select" ON public.project_sources
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.is_org_member(p.organization_id)
      )
    )
  );
CREATE POLICY "project_sources_insert" ON public.project_sources
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );
CREATE POLICY "project_sources_update" ON public.project_sources
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );
CREATE POLICY "project_sources_delete" ON public.project_sources
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.projects p WHERE p.id = project_id AND (
        p.user_id = auth.uid() OR public.can_write_org(p.organization_id)
      )
    )
  );

-- =============================================================
-- ADD REALTIME + AWS COLUMNS TO scans TABLE
-- =============================================================
DO $$ BEGIN
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS current_phase TEXT;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS percent_complete INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS critical_count INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS high_count INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS medium_count INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS low_count INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS informational_count INTEGER DEFAULT 0;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS engines_run TEXT[];
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS engines_skipped TEXT[];
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS repo_file_count INTEGER;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS repo_size_bytes BIGINT;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS languages_detected TEXT[];
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS frameworks_detected TEXT[];
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS sqs_message_id TEXT;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS target_url TEXT;
  ALTER TABLE public.scans ADD COLUMN IF NOT EXISTS scan_config JSONB DEFAULT '{}';
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Column additions: %', SQLERRM;
END $$;

-- Extended status enum value
DO $$ BEGIN
  ALTER TYPE public.scan_status ADD VALUE IF NOT EXISTS 'fetching_code';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.scan_status ADD VALUE IF NOT EXISTS 'cancelled';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- =============================================================
-- PERFORMANCE INDEXES
-- =============================================================
CREATE INDEX IF NOT EXISTS idx_findings_scan_severity
  ON public.findings(scan_id, severity);
CREATE INDEX IF NOT EXISTS idx_findings_project_status
  ON public.findings(project_id, status);
CREATE INDEX IF NOT EXISTS idx_scans_project_created
  ON public.scans(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scan_timestamp
  ON public.scan_logs(scan_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_perf_metrics_scan
  ON public.performance_metrics(scan_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_github_connections_user
  ON public.github_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_project_sources_project
  ON public.project_sources(project_id);

-- =============================================================
-- ENABLE REALTIME on key tables
-- =============================================================
-- Run in Supabase Dashboard > Database > Replication if not already:
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.scans;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.findings;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.scan_logs;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.performance_metrics;
