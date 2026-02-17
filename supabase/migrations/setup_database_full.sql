-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create PROFILES table if not exists
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    full_name TEXT,
    avatar_url TEXT,
    updated_at TIMESTAMP WITH TIME ZONE
);

-- 2. Create ORGANIZATIONS table if not exists
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    name TEXT NOT NULL,
    code TEXT UNIQUE, -- Added unique code
    type TEXT DEFAULT 'ORG' -- Added type
);

-- Ensure columns exist if table already existed without them
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'organizations' AND column_name = 'type') THEN
        ALTER TABLE organizations ADD COLUMN type TEXT DEFAULT 'ORG';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'organizations' AND column_name = 'code') THEN
        ALTER TABLE organizations ADD COLUMN code TEXT UNIQUE;
        CREATE INDEX IF NOT EXISTS idx_organizations_code ON organizations(code);
    END IF;
END $$;

-- 3. Create ORGANIZATION_MEMBERS table if not exists
CREATE TABLE IF NOT EXISTS public.organization_members (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
    UNIQUE(organization_id, user_id)
);

-- 4. Create PROJECTS table if not exists (for existing app logic)
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    last_scan TIMESTAMP WITH TIME ZONE
);


-- Row Level Security (RLS) policies
-- Note: 'create policy if not exists' is not standard SQL, so we drop and recreate or catch errors.
-- We will use a DO block to handle policies safely.

DO $$
BEGIN
    -- Enable RLS on all tables
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

    -- PROFILES Policies
    BEGIN
        CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles FOR SELECT USING ( true );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    BEGIN
        CREATE POLICY "Users can insert their own profile." ON public.profiles FOR INSERT WITH CHECK ( auth.uid() = id );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    BEGIN
        CREATE POLICY "Users can update own profile." ON public.profiles FOR UPDATE USING ( auth.uid() = id );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    -- ORGANIZATIONS Policies
    BEGIN
        CREATE POLICY "Users view joined organizations" ON public.organizations FOR SELECT USING (
            auth.uid() IN (SELECT user_id FROM organization_members WHERE organization_id = id)
        );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    BEGIN
        CREATE POLICY "Anyone can create organization" ON public.organizations FOR INSERT WITH CHECK ( true );
    EXCEPTION WHEN duplicate_object THEN NULL; END;
    
    BEGIN
         CREATE POLICY "Owners update organization" ON public.organizations FOR UPDATE USING (
            auth.uid() IN (SELECT user_id FROM organization_members WHERE organization_id = id AND role = 'owner')
        );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    -- MEMBERS Policies
    BEGIN
        CREATE POLICY "Members view other members" ON public.organization_members FOR SELECT USING (
            organization_id IN (SELECT organization_id FROM organization_members WHERE user_id = auth.uid())
        );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    BEGIN
         CREATE POLICY "Users can join (insert self)" ON public.organization_members FOR INSERT WITH CHECK ( auth.uid() = user_id );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

    -- PROJECTS Policies
    BEGIN
        CREATE POLICY "Members view projects" ON public.projects FOR SELECT USING (
             organization_id IN (SELECT organization_id FROM organization_members WHERE user_id = auth.uid())
        );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

     BEGIN
        CREATE POLICY "Members create projects" ON public.projects FOR INSERT WITH CHECK (
             organization_id IN (SELECT organization_id FROM organization_members WHERE user_id = auth.uid())
        );
    EXCEPTION WHEN duplicate_object THEN NULL; END;

END $$;

-- 5. Trigger for New Users -> Profile Creation
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
