-- ============================================================
-- Create a SECURITY DEFINER function for organization creation
-- This bypasses RLS safely — it still uses auth.uid() for the
-- member insert, ensuring only authenticated users can call it.
-- 
-- Run this in Supabase SQL Editor AFTER the nuclear_rls_fix.
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_org_with_owner(
    p_name text,
    p_slug text,
    p_code text,
    p_type text DEFAULT 'ORG'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_org_id uuid;
    v_user_id uuid;
BEGIN
    -- Get current user
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Create organization
    INSERT INTO public.organizations (name, slug, code, type)
    VALUES (p_name, p_slug, p_code, p_type)
    RETURNING id INTO v_org_id;

    -- Add user as owner
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org_id, v_user_id, 'owner');

    RETURN json_build_object('id', v_org_id, 'name', p_name, 'slug', p_slug);
END;
$$;
