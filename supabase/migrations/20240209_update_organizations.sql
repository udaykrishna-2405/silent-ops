-- Add 'type' column if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'organizations' AND column_name = 'type') THEN
        ALTER TABLE organizations ADD COLUMN type TEXT DEFAULT 'ORG';
    END IF;
END $$;

-- Add 'code' column if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'organizations' AND column_name = 'code') THEN
        ALTER TABLE organizations ADD COLUMN code TEXT UNIQUE;
        CREATE INDEX IF NOT EXISTS idx_organizations_code ON organizations(code);
    END IF;
END $$;

-- Ensure 'users' table exists as public.users if not using auth.users directly (Supabase uses auth.users by default, but app might use public.users for profiles)
-- This script assumes standard Supabase 'public.organizations' and 'public.organization_members' structure.

-- Policies (Row Level Security) for Organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Allow users to view organizations they belong to
CREATE POLICY "Users can view organizations they belong to" 
ON organizations FOR SELECT 
USING (
  auth.uid() IN (SELECT user_id FROM organization_members WHERE organization_id = id)
);

-- Allow users to create organizations
CREATE POLICY "Users can create organizations" 
ON organizations FOR INSERT 
WITH CHECK (true); -- Ideally restrict to authenticated users

-- Allow owners to update organizations
CREATE POLICY "Owners can update organizations" 
ON organizations FOR UPDATE 
USING (
  auth.uid() IN (SELECT user_id FROM organization_members WHERE organization_id = id AND role = 'owner')
);

-- Access Code Migration for existing Orgs (Example: Generate random code if null)
-- UPDATE organizations SET code = UPPER(SUBSTRING(MD5(RANDOM()::TEXT), 1, 8)) WHERE code IS NULL;
