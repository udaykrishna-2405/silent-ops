-- ============================================================
-- SilentOps Comprehensive Schema Fix
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- 1. FIX ROLE CONSTRAINT on organization_members
--    Allow: owner, admin, developer, tester, member
-- ============================================================
ALTER TABLE public.organization_members DROP CONSTRAINT IF EXISTS organization_members_role_check;
ALTER TABLE public.organization_members
  ADD CONSTRAINT organization_members_role_check
  CHECK (role IN ('owner', 'admin', 'developer', 'tester', 'member'));

-- ============================================================
-- 2. FIX ORGANIZATION TYPE CONSTRAINT
--    Code uses 'ORG' / 'PERSONAL' but schema had 'personal' / 'team'
-- ============================================================
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_type_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_type_check
  CHECK (type IN ('ORG', 'PERSONAL', 'personal', 'team'));

-- ============================================================
-- 3. FIX SCAN STATUS CONSTRAINT
--    Add 'in_progress' alongside existing values
-- ============================================================
ALTER TABLE public.scans DROP CONSTRAINT IF EXISTS scans_status_check;
ALTER TABLE public.scans
  ADD CONSTRAINT scans_status_check
  CHECK (status IN ('pending', 'running', 'in_progress', 'completed', 'failed'));

-- ============================================================
-- 4. CREATE api_tests TABLE (referenced in code but missing)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.api_tests (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  endpoint_url text NOT NULL,
  method text CHECK (method IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD')) DEFAULT 'GET',
  headers jsonb,
  body jsonb,
  expected_status int,
  status text CHECK (status IN ('pending', 'running', 'completed', 'failed')) DEFAULT 'pending',
  result jsonb,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.api_tests ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 5. FIX RLS — Security Definer function to break recursion
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid();
END;
$$;

-- ============================================================
-- 6. DROP ALL EXISTING POLICIES (clean slate)
-- ============================================================

-- organization_members
DROP POLICY IF EXISTS "Members can view other members" ON public.organization_members;
DROP POLICY IF EXISTS "Users can view own membership" ON public.organization_members;

-- organizations
DROP POLICY IF EXISTS "Members can view organizations" ON public.organizations;
DROP POLICY IF EXISTS "Users can view organizations they belong to" ON public.organizations;
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;
DROP POLICY IF EXISTS "Owners can update organizations" ON public.organizations;

-- projects
DROP POLICY IF EXISTS "Members can view projects" ON public.projects;
DROP POLICY IF EXISTS "Admins and devs can create projects" ON public.projects;

-- scans
DROP POLICY IF EXISTS "Members can view scans" ON public.scans;

-- findings
DROP POLICY IF EXISTS "Members can view findings" ON public.findings;

-- ============================================================
-- 7. RECREATE ALL POLICIES using safe function
-- ============================================================

-- Organization Members: SELECT
CREATE POLICY "Members can view other members" ON public.organization_members
  FOR SELECT USING (organization_id IN (SELECT public.get_user_org_ids()));

-- Organization Members: INSERT (for onboarding — users must be able to insert themselves)
CREATE POLICY "Users can insert own membership" ON public.organization_members
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Organizations: SELECT
CREATE POLICY "Members can view organizations" ON public.organizations
  FOR SELECT USING (id IN (SELECT public.get_user_org_ids()));

-- Organizations: INSERT (anyone authenticated can create)
CREATE POLICY "Users can create organizations" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Organizations: UPDATE (owners only)
CREATE POLICY "Owners can update organizations" ON public.organizations
  FOR UPDATE USING (
    id IN (
      SELECT organization_id FROM public.organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- Projects: SELECT
CREATE POLICY "Members can view projects" ON public.projects
  FOR SELECT USING (organization_id IN (SELECT public.get_user_org_ids()));

-- Projects: INSERT
CREATE POLICY "Admins and devs can create projects" ON public.projects
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE organization_id = projects.organization_id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin', 'developer')
    )
  );

-- Projects: DELETE
CREATE POLICY "Admins can delete projects" ON public.projects
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE organization_id = projects.organization_id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
    )
  );

-- Scans: SELECT
CREATE POLICY "Members can view scans" ON public.scans
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = scans.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- Scans: INSERT
CREATE POLICY "Members can create scans" ON public.scans
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = scans.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- Scans: UPDATE (for status changes)
CREATE POLICY "Members can update scans" ON public.scans
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = scans.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- Findings: SELECT
CREATE POLICY "Members can view findings" ON public.findings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = findings.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- api_tests: SELECT
CREATE POLICY "Members can view api_tests" ON public.api_tests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = api_tests.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- api_tests: INSERT
CREATE POLICY "Members can create api_tests" ON public.api_tests
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = api_tests.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );
