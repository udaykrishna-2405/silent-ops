-- Comprehensive V2 Fix for Infinite Recursion in RLS Policies

-- 1. Create a secure, non-recursive function to fetch user's organizations
-- We use SECURITY DEFINER to bypass RLS on the table itself when executed by this function.
-- Setting search_path is a security best practice for SECURITY DEFINER functions.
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

-- 2. Clean up ALL existing RLS policies that might be recursive
-- We drop policies on multiple tables to ensure a clean slate.

-- Drop Organization Members policies
DROP POLICY IF EXISTS "Members can view other members" ON public.organization_members;
DROP POLICY IF EXISTS "Users can view own membership" ON public.organization_members;

-- Drop Organizations policies
DROP POLICY IF EXISTS "Members can view organizations" ON public.organizations;
DROP POLICY IF EXISTS "Users can view organizations they belong to" ON public.organizations;
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations; -- Recreate to be safe or leave if not recursive (usually Insert check(true) is fine) - we'll leave insert alone if it's just 'true' or check constraints, but let's be safe.
-- Actually, "Users can create organizations" with CHECK(true) doesn't recurse. We can leave it.

-- Drop Projects policies (often check organization_members)
DROP POLICY IF EXISTS "Members can view projects" ON public.projects;
DROP POLICY IF EXISTS "Admins and devs can create projects" ON public.projects;

-- Drop Scans policies
DROP POLICY IF EXISTS "Members can view scans" ON public.scans;

-- Drop Findings policies
DROP POLICY IF EXISTS "Members can view findings" ON public.findings;


-- 3. Re-create policies using the safe function

-- A. Organization Members
-- Users can see rows where the organization_id is in their list of orgs.
-- This effectively allows seeing all members of your orgs.
CREATE POLICY "Members can view other members" ON public.organization_members
  FOR SELECT USING (
    organization_id IN (SELECT public.get_user_org_ids())
  );

-- B. Organizations
-- Users can see orgs they belong to.
CREATE POLICY "Members can view organizations" ON public.organizations
  FOR SELECT USING (
    id IN (SELECT public.get_user_org_ids())
  );

-- C. Projects
-- Users can see projects if they belong to the organization.
CREATE POLICY "Members can view projects" ON public.projects
  FOR SELECT USING (
    organization_id IN (SELECT public.get_user_org_ids())
  );

-- Admins/Devs creation policy:
-- Checks if user is in org AND has role.
-- We can use the function for org check, but for role we need to check organization_members again.
-- Use the specific lookup which is safe if we don't scan full table?
-- Actually, if we use a non-recursive function for checking role it would be best.
-- But standard RLS on projects might trigger organization_members read.
-- If organization_members read uses `get_user_org_ids` (which uses SECURITY DEFINER), it terminates recursion.
-- So standard check IS safe now.
CREATE POLICY "Admins and devs can create projects" ON public.projects
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE organization_id = projects.organization_id
      AND user_id = auth.uid()
      AND role IN ('admin', 'developer')
    )
  );

-- D. Scans
-- Use JOINs but filtering by organization access via function is cleaner if possible,
-- but standard JOIN on projects is fine if projects Policy is safe.
-- However, existing policy joined organization_members. Let's simplify.
-- Access allow if user is in the project's organization.
CREATE POLICY "Members can view scans" ON public.scans
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = scans.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );

-- E. Findings
-- Similar to scans.
CREATE POLICY "Members can view findings" ON public.findings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = findings.project_id
      AND projects.organization_id IN (SELECT public.get_user_org_ids())
    )
  );
