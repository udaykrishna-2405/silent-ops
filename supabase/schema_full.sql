-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- PROFILES
create table if not exists public.profiles (
  id uuid references auth.users not null primary key,
  full_name text,
  avatar_url text,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- ORGANIZATIONS
create table if not exists public.organizations (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  slug text unique,
  code text unique,
  type text check (type in ('personal', 'team')) default 'team',
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- ORGANIZATION MEMBERS
create table if not exists public.organization_members (
  id uuid default uuid_generate_v4() primary key,
  organization_id uuid references public.organizations(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text check (role in ('admin', 'developer', 'viewer')) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  unique(organization_id, user_id)
);

-- PROJECTS
create table if not exists public.projects (
  id uuid default uuid_generate_v4() primary key,
  organization_id uuid references public.organizations(id) on delete cascade not null,
  name text not null,
  description text,
  repository_url text,
  type text check (type in ('web', 'api', 'mobile', 'other')) default 'web',
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- SCANS
create table if not exists public.scans (
  id uuid default uuid_generate_v4() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  type text check (type in ('sast', 'dast', 'api', 'e2e')) not null,
  status text check (status in ('pending', 'running', 'completed', 'failed')) default 'pending',
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  result_summary jsonb,
  created_by uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- FINDINGS
create table if not exists public.findings (
  id uuid default uuid_generate_v4() primary key,
  scan_id uuid references public.scans(id) on delete cascade not null,
  project_id uuid references public.projects(id) on delete cascade not null,
  title text not null,
  description text,
  severity text check (severity in ('critical', 'high', 'medium', 'low', 'info')) not null,
  status text check (status in ('open', 'fixed', 'ignored')) default 'open',
  location text,
  line_number int,
  remediation text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid default uuid_generate_v4() primary key,
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(id),
  action text not null,
  target_resource text,
  details jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- API TESTS
create table if not exists public.api_tests (
    id uuid default uuid_generate_v4() primary key,
    project_id uuid references public.projects(id) on delete cascade not null,
    name text not null,
    method text not null,
    url text not null,
    headers jsonb,
    body text,
    expected_status int,
    created_at timestamp with time zone default timezone('utc'::text, now())
);

-- UI TESTS
create table if not exists public.ui_tests (
    id uuid default uuid_generate_v4() primary key,
    project_id uuid references public.projects(id) on delete cascade not null,
    name text not null,
    script_content text, -- Playwright script
    created_at timestamp with time zone default timezone('utc'::text, now())
);

-- RISK REPORTS
create table if not exists public.risk_reports (
    id uuid default uuid_generate_v4() primary key,
    project_id uuid references public.projects(id) on delete cascade not null,
    score int,
    details jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now())
);

-- RLS
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.scans enable row level security;
alter table public.findings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.api_tests enable row level security;
alter table public.ui_tests enable row level security;
alter table public.risk_reports enable row level security;

-- Create basic policies (simplified for initial setup)
create policy "Public profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can insert their own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- Org policies need robust checks, but for now allow members to view
create policy "Members can view orgs" on public.organizations for select using (
  exists (select 1 from public.organization_members where organization_id = organizations.id and user_id = auth.uid())
);

-- Allow creation of orgs
create policy "Users can create organizations" on public.organizations for insert with check (true);

-- Members
create policy "Members can view members" on public.organization_members for select using (
  exists (select 1 from public.organization_members om where om.organization_id = organization_members.organization_id and om.user_id = auth.uid())
);

-- Projects
create policy "Members can view projects" on public.projects for select using (
  exists (select 1 from public.organization_members where organization_id = projects.organization_id and user_id = auth.uid())
);

-- Handle new user
create or replace function public.handle_new_user() 
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;

-- Trigger (drop if exists to avoid error)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
