-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- PROFILES (Global User Data)
create table public.profiles (
  id uuid references auth.users not null primary key,
  full_name text,
  avatar_url text,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- ORGANIZATIONS
create table public.organizations (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  slug text unique, -- for friendly urls
  code text unique, -- for joining
  type text check (type in ('personal', 'team')) default 'team',
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- ORGANIZATION MEMBERS (RBAC)
create table public.organization_members (
  id uuid default uuid_generate_v4() primary key,
  organization_id uuid references public.organizations(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text check (role in ('admin', 'developer', 'tester')) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  unique(organization_id, user_id)
);

-- PROJECTS
create table public.projects (
  id uuid default uuid_generate_v4() primary key,
  organization_id uuid references public.organizations(id) on delete cascade not null,
  name text not null,
  description text,
  repository_url text,
  type text check (type in ('web', 'api', 'mobile', 'other')) default 'web',
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- SCANS
create table public.scans (
  id uuid default uuid_generate_v4() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  type text check (type in ('sast', 'dast', 'api', 'e2e')) not null,
  status text check (status in ('pending', 'running', 'completed', 'failed')) default 'pending',
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  result_summary jsonb, -- { "high": 2, "medium": 5 }
  created_by uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- FINDINGS (Vulnerabilities)
create table public.findings (
  id uuid default uuid_generate_v4() primary key,
  scan_id uuid references public.scans(id) on delete cascade not null,
  project_id uuid references public.projects(id) on delete cascade not null, -- denormalized for easier querying
  title text not null,
  description text,
  severity text check (severity in ('critical', 'high', 'medium', 'low', 'info')) not null,
  status text check (status in ('open', 'fixed', 'ignored')) default 'open',
  location text, -- file path or url
  line_number int,
  remediation text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.scans enable row level security;
alter table public.findings enable row level security;

-- POLICIES

-- Profiles: Users can view their own profile and create it.
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- Organizations: Visible if you are a member
create policy "Members can view organizations" on public.organizations
  for select using (
    exists (
      select 1 from public.organization_members
      where organization_members.organization_id = organizations.id
      and organization_members.user_id = auth.uid()
    )
  );
  
-- Organization Members: Visible if you are in the org
create policy "Members can view other members" on public.organization_members
  for select using (
    exists (
      select 1 from public.organization_members as om
      where om.organization_id = organization_members.organization_id
      and om.user_id = auth.uid()
    )
  );

-- Projects: Visible if in org
create policy "Members can view projects" on public.projects
  for select using (
    exists (
      select 1 from public.organization_members
      where organization_members.organization_id = projects.organization_id
      and organization_members.user_id = auth.uid()
    )
  );

create policy "Admins and devs can create projects" on public.projects
  for insert with check (
    exists (
      select 1 from public.organization_members
      where organization_members.organization_id = projects.organization_id
      and organization_members.user_id = auth.uid()
      and organization_members.role in ('admin', 'developer')
    )
  );

-- Scans: Visible if in org
create policy "Members can view scans" on public.scans
  for select using (
    exists (
      select 1 from public.organization_members
      join public.projects on projects.id = scans.project_id
      where organization_members.organization_id = projects.organization_id
      and organization_members.user_id = auth.uid()
    )
  );

-- Findings: Visible if in org
create policy "Members can view findings" on public.findings
  for select using (
    exists (
      select 1 from public.organization_members
      join public.projects on projects.id = findings.project_id
      where organization_members.organization_id = projects.organization_id
      and organization_members.user_id = auth.uid()
    )
  );

-- HELPER FUNCTIONS
-- Function to handle new user signup (trigger)
create or replace function public.handle_new_user() 
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
