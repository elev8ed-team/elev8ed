-- ==============================================================================
-- ELEV8ED RBAC & ROW LEVEL SECURITY (RLS) POLICIES
-- Companion to database_schema.txt (exact live enums & tables).
-- Safe to run on top of an existing database created from database_schema.txt.
-- Role hierarchy: super_core > department_head > subhead > executive
-- ==============================================================================

-- 1. SECURITY DEFINER HELPERS (Avoid recursive RLS checks on `members`)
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

create or replace function public.get_member_id(ws_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.members
  where workspace_id = ws_id
    and user_id = auth.uid()
    and status = 'active'
  limit 1;
$$;

create or replace function public.get_member_role(ws_id uuid)
returns public.user_role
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

-- 2. ENABLE RLS ON ALL OPERATIONAL TABLES
alter table public.workspaces enable row level security;
alter table public.tenures enable row level security;
alter table public.departments enable row level security;
alter table public.members enable row level security;
alter table public.tasks enable row level security;
alter table public.candidates enable row level security;
alter table public.candidate_reviews enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.certificate_templates enable row level security;
alter table public.certificates enable row level security;
alter table public.finances_and_sponsorships enable row level security;

-- 3. MEMBERS (Roster visibility & hierarchy control)
drop policy if exists "Users can view own memberships" on public.members;
drop policy if exists "Members view workspace roster" on public.members;
create policy "Members view workspace roster"
  on public.members for select
  to authenticated
  using (user_id = auth.uid() or public.is_workspace_member(workspace_id));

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

-- 4. TASKS (super_core = all; dept_head/subhead = own dept; executive = own tasks)
drop policy if exists "Members view tasks" on public.tasks;
create policy "Members view tasks"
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
        public.get_member_role(workspace_id) in ('department_head', 'subhead')
        and (department_id is null or department_id = public.get_member_department_id(workspace_id))
      )
      or created_by = public.get_member_id(workspace_id)
    )
  );

drop policy if exists "RBAC update tasks" on public.tasks;
create policy "RBAC update tasks"
  on public.tasks for update
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) in ('department_head', 'subhead')
      and department_id = public.get_member_department_id(workspace_id)
    )
    or assigned_to = public.get_member_id(workspace_id)
    or created_by = public.get_member_id(workspace_id)
  );

drop policy if exists "RBAC delete tasks" on public.tasks;
create policy "RBAC delete tasks"
  on public.tasks for delete
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) in ('department_head', 'subhead')
      and department_id = public.get_member_department_id(workspace_id)
    )
  );

-- 5. CANDIDATES (Recruitment Pipeline)
drop policy if exists "Members view candidates" on public.candidates;
create policy "Members view candidates"
  on public.candidates for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Core and heads manage candidates insert" on public.candidates;
create policy "Core and heads manage candidates insert"
  on public.candidates for insert
  to authenticated
  with check (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) in ('department_head', 'subhead')
      and (preferred_dept_id is null or preferred_dept_id = public.get_member_department_id(workspace_id))
    )
  );

drop policy if exists "Core and heads manage candidates update" on public.candidates;
create policy "Core and heads manage candidates update"
  on public.candidates for update
  to authenticated
  using (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) in ('department_head', 'subhead')
      and preferred_dept_id = public.get_member_department_id(workspace_id)
    )
  );

drop policy if exists "Super core deletes candidates" on public.candidates;
create policy "Super core deletes candidates"
  on public.candidates for delete
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

-- 6. WORKSPACE INVITATIONS
drop policy if exists "Core and heads view invitations" on public.workspace_invitations;
create policy "Core and heads view invitations"
  on public.workspace_invitations for select
  to authenticated
  using (public.get_member_role(workspace_id) in ('super_core', 'department_head'));

drop policy if exists "Core and heads create invitations" on public.workspace_invitations;
create policy "Core and heads create invitations"
  on public.workspace_invitations for insert
  to authenticated
  with check (
    public.get_member_role(workspace_id) = 'super_core'
    or (
      public.get_member_role(workspace_id) = 'department_head'
      and role in ('subhead', 'executive')
      and (department_id is null or department_id = public.get_member_department_id(workspace_id))
    )
  );

-- 7. CERTIFICATES (CertiSwift Vault)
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

drop policy if exists "Super core deletes certificates" on public.certificates;
create policy "Super core deletes certificates"
  on public.certificates for delete
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core');

-- 8. FINANCES & SPONSORSHIPS (Super core & department heads only)
drop policy if exists "Core and heads view finances" on public.finances_and_sponsorships;
create policy "Core and heads view finances"
  on public.finances_and_sponsorships for select
  to authenticated
  using (public.get_member_role(workspace_id) in ('super_core', 'department_head'));

drop policy if exists "Super core manages finances" on public.finances_and_sponsorships;
create policy "Super core manages finances"
  on public.finances_and_sponsorships for all
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core')
  with check (public.get_member_role(workspace_id) = 'super_core');
