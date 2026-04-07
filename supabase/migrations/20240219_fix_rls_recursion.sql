-- Fix infinite recursion in organization_members policy

-- 1. Create a security definer function to get the current user's organization IDs
-- This bypasses RLS to avoid the recursion loop when querying organization_members
CREATE OR REPLACE FUNCTION get_user_org_ids()
RETURNS SETOF uuid AS $$
BEGIN
  RETURN QUERY
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Drop the problematic recursive policies

-- Drop existing policy on organization_members
DROP POLICY IF EXISTS "Members can view other members" ON public.organization_members;

-- Drop existing policy on organizations
DROP POLICY IF EXISTS "Members can view organizations" ON public.organizations;
-- Also drop "Users can view organizations they belong to" if it exists from previous migrations
DROP POLICY IF EXISTS "Users can view organizations they belong to" ON public.organizations;


-- 3. Create new, non-recursive policies

-- Organization Members: Users can view members of organizations they belong to (using the function)
CREATE POLICY "Members can view other members" ON public.organization_members
  FOR SELECT USING (
    organization_id IN (SELECT get_user_org_ids())
  );

-- Organizations: Users can view organizations they belong to (using the function)
CREATE POLICY "Members can view organizations" ON public.organizations
  FOR SELECT USING (
    id IN (SELECT get_user_org_ids())
  );
