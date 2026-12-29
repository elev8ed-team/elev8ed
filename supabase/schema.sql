-- ==============================================================================
-- ELEV8ED DATABASE SCHEMA (Supabase / PostgreSQL)
-- Aligned with the active workspace model: workspaces -> tenures -> departments -> members
-- Safe to run on an existing project (uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS)
-- ==============================================================================

create extension if not exists "pgcrypto";

-- ==============================================================================
-- 1. CORE TABLES (Matches active app/workspace & app/dashboard queries)
-- ==============================================================================

create table if not exists public.workspaces (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text unique not null,
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.tenures (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  year_label text not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.departments (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  name text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(workspace_id, name)
);

create table if not exists public.members (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete set null,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  tenure_id uuid references public.tenures(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  full_name text not null,
  email text,
  role text check (role in ('super_core', 'department_head', 'member')) default 'member' not null,
  status text check (status in ('active', 'invited', 'inactive')) default 'active' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Ensure optional columns exist if members table was created earlier without them
alter table public.members add column if not exists department_id uuid references public.departments(id) on delete set null;
alter table public.members add column if not exists email text;

-- Prevent duplicate active memberships for the same user inside one workspace
create unique index if not exists members_workspace_user_unique
  on public.members (workspace_id, user_id)
  where user_id is not null;

-- ==============================================================================
-- 2. OPERATIONAL TABLES (Tasks, Recruitment Pipeline, CertiSwift Vault)
-- ==============================================================================

create table if not exists public.tasks (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  department_id uuid references public.departments(id) on delete set null,
  department_name text not null default 'General',
  title text not null,
  description text,
  status text check (status in ('backlog', 'in_progress', 'review', 'done')) default 'backlog' not null,
  priority text check (priority in ('urgent', 'medium', 'low')) default 'medium' not null,
  assignee_id uuid references auth.users(id) on delete set null,
  assignee_name text default 'Core Team' not null,
  due_date text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.recruitment_applicants (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  department_id uuid references public.departments(id) on delete set null,
  department_name text not null default 'General',
  full_name text not null,
  email text not null,
  portfolio_url text,
  stage text check (stage in ('applied', 'interview', 'accepted', 'rejected')) default 'applied' not null,
  notes text,
  applied_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.certificates (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  title text not null,
  issuer text not null,
  recipient_name text not null,
  recipient_email text,
  certificate_code text unique not null,
  status text check (status in ('active', 'revoked')) default 'active' not null,
  issued_by uuid references auth.users(id) on delete set null,
  issued_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ==============================================================================
-- 3. UPDATED_AT TRIGGER HELPER
-- ==============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists applicants_set_updated_at on public.recruitment_applicants;
create trigger applicants_set_updated_at
  before update on public.recruitment_applicants
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 4. RBAC HELPER FUNCTIONS (SECURITY DEFINER avoids recursive RLS errors)
-- Hierarchy: super_core > department_head > member
-- ==============================================================================

create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where workspace_id = ws_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.get_member_role(ws_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.members
  where workspace_id = ws_id
    and user_id = auth.uid()
    and status = 'active'
  limit 1;
$$;

create or replace function public.get_member_department_id(ws_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select department_id from public.members
  where workspace_id = ws_id
    and user_id = auth.uid()
    and status = 'active'
  limit 1;
$$;

-- ==============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- Enforces server-side RBAC for super_core, department_head, and member
-- ==============================================================================

alter table public.workspaces enable row level security;
alter table public.tenures enable row level security;
alter table public.departments enable row level security;
alter table public.members enable row level security;
alter table public.tasks enable row level security;
alter table public.recruitment_applicants enable row level security;
alter table public.certificates enable row level security;

-- WORKSPACES
drop policy if exists "Members view their workspaces" on public.workspaces;
create policy "Members view their workspaces"
  on public.workspaces for select
  to authenticated
  using (owner_id = auth.uid() or public.is_workspace_member(id));

drop policy if exists "Authenticated users create workspaces" on public.workspaces;
create policy "Authenticated users create workspaces"
  on public.workspaces for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Super core updates workspace" on public.workspaces;
create policy "Super core updates workspace"
  on public.workspaces for update
  to authenticated
  using (owner_id = auth.uid() or public.get_member_role(id) = 'super_core');

drop policy if exists "Owner deletes workspace" on public.workspaces;
create policy "Owner deletes workspace"
  on public.workspaces for delete
  to authenticated
  using (owner_id = auth.uid());

-- TENURES
drop policy if exists "Members view tenures" on public.tenures;
create policy "Members view tenures"
  on public.tenures for select
  to authenticated
  using (
    public.is_workspace_member(workspace_id)
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

drop policy if exists "Owner or super_core manages tenures" on public.tenures;
create policy "Owner or super_core manages tenures"
  on public.tenures for all
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  )
  with check (
    public.get_member_role(workspace_id) = 'super_core'
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

-- DEPARTMENTS
drop policy if exists "Members view departments" on public.departments;
create policy "Members view departments"
  on public.departments for select
  to authenticated
  using (
    public.is_workspace_member(workspace_id)
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

drop policy if exists "Super core manages departments" on public.departments;
create policy "Super core manages departments"
  on public.departments for all
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  )
  with check (
    public.get_member_role(workspace_id) = 'super_core'
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

-- MEMBERS
drop policy if exists "Members view workspace roster" on public.members;
create policy "Members view workspace roster"
  on public.members for select
  to authenticated
  using (user_id = auth.uid() or public.is_workspace_member(workspace_id));

drop policy if exists "Owner self-enroll or core invites" on public.members;
create policy "Owner self-enroll or core invites"
  on public.members for insert
  to authenticated
  with check (
    -- Workspace creator bootstrapping themselves as super_core
    (
      user_id = auth.uid()
      and exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
    )
    -- Super core can invite anyone to any role
    or public.get_member_role(workspace_id) = 'super_core'
    -- Department head can invite regular members into their own department
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and role = 'member'
      and (department_id is null or department_id = public.get_member_department_id(workspace_id))
    )
  );

drop policy if exists "Super core updates members" on public.members;
create policy "Super core updates members"
  on public.members for update
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

drop policy if exists "Super core removes members" on public.members;
create policy "Super core removes members"
  on public.members for delete
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

-- TASKS
drop policy if exists "Members view workspace tasks" on public.tasks;
create policy "Members view workspace tasks"
  on public.tasks for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Members create tasks" on public.tasks;
create policy "Members create tasks"
  on public.tasks for insert
  to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and (
      public.get_member_role(workspace_id) = 'super_core'
      or (
        public.get_member_role(workspace_id) = 'department_head'
        and (department_id is null or department_id = public.get_member_department_id(workspace_id))
      )
      or created_by = auth.uid()
    )
  );

drop policy if exists "RBAC update tasks" on public.tasks;
create policy "RBAC update tasks"
  on public.tasks for update
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and department_id = public.get_member_department_id(workspace_id)
    )
    or assignee_id = auth.uid()
    or created_by = auth.uid()
  );

drop policy if exists "RBAC delete tasks" on public.tasks;
create policy "RBAC delete tasks"
  on public.tasks for delete
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and department_id = public.get_member_department_id(workspace_id)
    )
  );

-- RECRUITMENT APPLICANTS
drop policy if exists "Members view applicants" on public.recruitment_applicants;
create policy "Members view applicants"
  on public.recruitment_applicants for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Heads and core create applicants" on public.recruitment_applicants;
create policy "Heads and core create applicants"
  on public.recruitment_applicants for insert
  to authenticated
  with check (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and (department_id is null or department_id = public.get_member_department_id(workspace_id))
    )
  );

drop policy if exists "Heads and core manage applicants" on public.recruitment_applicants;
create policy "Heads and core manage applicants"
  on public.recruitment_applicants for update
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and department_id = public.get_member_department_id(workspace_id)
    )
  );

drop policy if exists "Super core deletes applicants" on public.recruitment_applicants;
create policy "Super core deletes applicants"
  on public.recruitment_applicants for delete
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

-- CERTIFICATES
drop policy if exists "Members view certificates" on public.certificates;
create policy "Members view certificates"
  on public.certificates for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Super core issues certificates" on public.certificates;
create policy "Super core issues certificates"
  on public.certificates for insert
  to authenticated
  with check (public.get_member_role(workspace_id) = 'super_core');

drop policy if exists "Super core updates certificates" on public.certificates;
create policy "Super core updates certificates"
  on public.certificates for update
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

drop policy if exists "Super core deletes certificates" on public.certificates;
create policy "Super core deletes certificates"
  on public.certificates for delete
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');
