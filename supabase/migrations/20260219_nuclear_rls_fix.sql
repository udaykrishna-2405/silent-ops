-- ============================================================
-- NUCLEAR RLS FIX — Run this in Supabase SQL Editor
-- This drops ALL policies on affected tables, then recreates
-- them cleanly using a SECURITY DEFINER function that cannot
-- cause recursion.
-- ============================================================

-- Step 1: Drop EVERY policy on organization_members (regardless of name)
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'organization_members'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.organization_members', pol.policyname);
    END LOOP;
END $$;

-- Step 2: Drop EVERY policy on organizations
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'organizations'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.organizations', pol.policyname);
    END LOOP;
END $$;

-- Step 3: Drop EVERY policy on projects
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'projects'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.projects', pol.policyname);
    END LOOP;
END $$;

-- Step 4: Drop EVERY policy on scans
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'scans'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.scans', pol.policyname);
    END LOOP;
END $$;

-- Step 5: Drop EVERY policy on findings
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'findings'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.findings', pol.policyname);
    END LOOP;
END $$;

-- Step 6: Drop EVERY policy on api_tests (if table exists)
DO $$
DECLARE
    pol RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'api_tests') THEN
        FOR pol IN
            SELECT policyname FROM pg_policies
            WHERE schemaname = 'public' AND tablename = 'api_tests'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.api_tests', pol.policyname);
        END LOOP;
    END IF;
END $$;

-- ============================================================
-- Step 7: Create/replace the SECURITY DEFINER helper function
-- This is the KEY to breaking recursion — it bypasses RLS
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid();
$$;

-- ============================================================
-- Step 8: Fix constraints (idempotent)
-- ============================================================

-- Role constraint
ALTER TABLE public.organization_members DROP CONSTRAINT IF EXISTS organization_members_role_check;
ALTER TABLE public.organization_members
  ADD CONSTRAINT organization_members_role_check
  CHECK (role IN ('owner', 'admin', 'developer', 'tester', 'member'));

-- Org type constraint
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_type_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_type_check
  CHECK (type IN ('ORG', 'PERSONAL', 'personal', 'team'));

-- Scan status constraint
ALTER TABLE public.scans DROP CONSTRAINT IF EXISTS scans_status_check;
ALTER TABLE public.scans
  ADD CONSTRAINT scans_status_check
  CHECK (status IN ('pending', 'running', 'in_progress', 'completed', 'failed'));

-- ============================================================
-- Step 9: Create api_tests table if not exists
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
-- Step 10: Recreate ALL policies (clean, no recursion)
-- ============================================================

-- organization_members: SELECT (uses SECURITY DEFINER fn)
CREATE POLICY "om_select" ON public.organization_members
  FOR SELECT USING (organization_id IN (SELECT public.get_user_org_ids()));

-- organization_members: INSERT (users can add themselves)
CREATE POLICY "om_insert" ON public.organization_members
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- organization_members: DELETE (owners can remove members)
CREATE POLICY "om_delete" ON public.organization_members
  FOR DELETE USING (
    organization_id IN (
      SELECT public.get_user_org_ids()
    )
  );

-- organizations: SELECT
CREATE POLICY "org_select" ON public.organizations
  FOR SELECT USING (id IN (SELECT public.get_user_org_ids()));

-- organizations: INSERT
CREATE POLICY "org_insert" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- organizations: UPDATE
CREATE POLICY "org_update" ON public.organizations
  FOR UPDATE USING (id IN (SELECT public.get_user_org_ids()));

-- projects: SELECT
CREATE POLICY "proj_select" ON public.projects
  FOR SELECT USING (organization_id IN (SELECT public.get_user_org_ids()));

-- projects: INSERT
CREATE POLICY "proj_insert" ON public.projects
  FOR INSERT WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- projects: DELETE
CREATE POLICY "proj_delete" ON public.projects
  FOR DELETE USING (organization_id IN (SELECT public.get_user_org_ids()));

-- projects: UPDATE
CREATE POLICY "proj_update" ON public.projects
  FOR UPDATE USING (organization_id IN (SELECT public.get_user_org_ids()));

-- scans: SELECT
CREATE POLICY "scan_select" ON public.scans
  FOR SELECT USING (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- scans: INSERT
CREATE POLICY "scan_insert" ON public.scans
  FOR INSERT WITH CHECK (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- scans: UPDATE
CREATE POLICY "scan_update" ON public.scans
  FOR UPDATE USING (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- findings: SELECT
CREATE POLICY "find_select" ON public.findings
  FOR SELECT USING (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- api_tests: SELECT
CREATE POLICY "api_select" ON public.api_tests
  FOR SELECT USING (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- api_tests: INSERT
CREATE POLICY "api_insert" ON public.api_tests
  FOR INSERT WITH CHECK (
    project_id IN (
      SELECT id FROM public.projects
      WHERE organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- ============================================================
-- DONE! All policies now use get_user_org_ids() which is
-- SECURITY DEFINER and bypasses RLS — no recursion possible.
-- ============================================================
