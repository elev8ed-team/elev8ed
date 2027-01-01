-- ==============================================================================
-- ELEV8ED RBAC, RLS POLICIES, INVITE RPCs & EVENTS/ATTENDANCE EXTENSION
-- Companion to database_schema.txt (exact live enums & tables).
-- Safe to run multiple times on top of an existing Supabase database.
-- Role hierarchy: super_core > department_head > subhead > executive
-- ==============================================================================

-- 1. EVENTS & ATTENDANCE TABLES (Extension for Phase 3 operations)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  tenure_id uuid references public.tenures(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  title text not null,
  description text,
  venue text not null default 'TBA',
  start_time timestamp with time zone not null,
  end_time timestamp with time zone,
  status text check (status in ('upcoming', 'ongoing', 'completed', 'cancelled')) default 'upcoming' not null,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.event_attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade not null,
  member_id uuid references public.members(id) on delete cascade not null,
  status text check (status in ('present', 'absent', 'excused')) default 'present' not null,
  marked_by uuid references public.members(id) on delete set null,
  marked_at timestamp with time zone default now() not null,
  unique (event_id, member_id)
);

create index if not exists idx_events_workspace on public.events (workspace_id, start_time desc);
create index if not exists idx_attendance_event on public.event_attendance (event_id);

-- 2. SECURITY DEFINER HELPERS (Avoid recursive RLS checks on `members`)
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

-- 3. INVITATION PREVIEW & ATOMIC ACCEPTANCE RPCs
-- Allows a newly signed-up user to inspect and accept an invite token safely.
create or replace function public.preview_workspace_invitation(invite_token uuid)
returns table (
  invitation_id uuid,
  workspace_id uuid,
  workspace_name text,
  workspace_slug text,
  department_id uuid,
  department_name text,
  email text,
  role public.user_role,
  expires_at timestamp with time zone,
  accepted_at timestamp with time zone
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id as invitation_id,
    i.workspace_id,
    w.name as workspace_name,
    w.slug as workspace_slug,
    i.department_id,
    d.name as department_name,
    i.email,
    i.role,
    i.expires_at,
    i.accepted_at
  from public.workspace_invitations i
  join public.workspaces w on w.id = i.workspace_id
  left join public.departments d on d.id = i.department_id
  where i.token = invite_token
  limit 1;
$$;

create or replace function public.accept_workspace_invitation(
  invite_token uuid,
  member_full_name text
)
returns table (
  workspace_slug text,
  workspace_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.workspace_invitations%rowtype;
  ws public.workspaces%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into inv
  from public.workspace_invitations
  where token = invite_token
  limit 1;

  if not found then
    raise exception 'Invitation not found';
  end if;

  if inv.accepted_at is not null then
    raise exception 'Invitation has already been accepted';
  end if;

  if inv.expires_at < now() then
    raise exception 'Invitation has expired';
  end if;

  select * into ws from public.workspaces where id = inv.workspace_id;

  insert into public.members (
    user_id,
    workspace_id,
    tenure_id,
    department_id,
    full_name,
    role,
    status
  )
  values (
    auth.uid(),
    inv.workspace_id,
    inv.tenure_id,
    inv.department_id,
    coalesce(nullif(trim(member_full_name), ''), split_part(inv.email, '@', 1)),
    inv.role,
    'active'
  )
  on conflict (user_id, workspace_id, tenure_id)
  do update set
    status = 'active',
    role = excluded.role,
    department_id = coalesce(excluded.department_id, public.members.department_id);

  update public.workspace_invitations
  set accepted_at = now()
  where id = inv.id;

  return query select ws.slug, ws.name;
end;
$$;

-- 4. ENABLE RLS ON ALL OPERATIONAL TABLES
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
alter table public.events enable row level security;
alter table public.event_attendance enable row level security;

-- 5. MEMBERS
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

-- 6. TASKS (super_core = all; dept_head/subhead = own dept; executive = own tasks)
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

-- 7. CANDIDATES & CANDIDATE REVIEWS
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

drop policy if exists "Reviewers view candidate reviews" on public.candidate_reviews;
create policy "Reviewers view candidate reviews"
  on public.candidate_reviews for select
  to authenticated
  using (
    exists (
      select 1 from public.candidates c
      where c.id = candidate_reviews.candidate_id
        and public.get_member_role(c.workspace_id) in ('super_core', 'department_head', 'subhead')
    )
  );

drop policy if exists "Reviewers insert candidate reviews" on public.candidate_reviews;
create policy "Reviewers insert candidate reviews"
  on public.candidate_reviews for insert
  to authenticated
  with check (
    exists (
      select 1 from public.candidates c
      where c.id = candidate_reviews.candidate_id
        and public.get_member_role(c.workspace_id) in ('super_core', 'department_head', 'subhead')
    )
  );

-- 8. WORKSPACE INVITATIONS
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

-- 9. CERTIFICATE TEMPLATES & CERTIFICATES (CertiSwift)
drop policy if exists "Members view certificate templates" on public.certificate_templates;
create policy "Members view certificate templates"
  on public.certificate_templates for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Super core manages certificate templates" on public.certificate_templates;
create policy "Super core manages certificate templates"
  on public.certificate_templates for all
  to authenticated
  using (public.get_member_role(workspace_id) = 'super_core')
  with check (public.get_member_role(workspace_id) = 'super_core');

drop policy if exists "Public verify certificates" on public.certificates;
create policy "Public verify certificates"
  on public.certificates for select
  to anon, authenticated
  using (true);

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

-- 10. FINANCES & SPONSORSHIPS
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

-- 11. EVENTS & ATTENDANCE
drop policy if exists "Members view events" on public.events;
create policy "Members view events"
  on public.events for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Leads create events" on public.events;
create policy "Leads create events"
  on public.events for insert
  to authenticated
  with check (
    public.get_member_role(workspace_id) in ('super_core', 'department_head', 'subhead')
  );

drop policy if exists "Leads update events" on public.events;
create policy "Leads update events"
  on public.events for update
  to authenticated
  using (
    public.get_member_role(workspace_id) in ('super_core', 'department_head', 'subhead')
  );

drop policy if exists "Core deletes events" on public.events;
create policy "Core deletes events"
  on public.events for delete
  to authenticated
  using (public.get_member_role(workspace_id) in ('super_core', 'department_head'));

drop policy if exists "Members view attendance" on public.event_attendance;
create policy "Members view attendance"
  on public.event_attendance for select
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_attendance.event_id
        and public.is_workspace_member(e.workspace_id)
    )
  );

drop policy if exists "Leads manage attendance" on public.event_attendance;
create policy "Leads manage attendance"
  on public.event_attendance for all
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_attendance.event_id
        and public.get_member_role(e.workspace_id) in ('super_core', 'department_head', 'subhead')
    )
  )
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_attendance.event_id
        and public.get_member_role(e.workspace_id) in ('super_core', 'department_head', 'subhead')
    )
  );

-- ==============================================================================
-- OPTIONAL: Create a public Storage bucket named `certificates` in Supabase
-- Dashboard -> Storage -> New Bucket -> Name: `certificates` (Public: ON)
-- Then add policies allowing authenticated users to upload & everyone to read:
--   insert into storage.buckets (id, name, public) values ('certificates', 'certificates', true) on conflict do nothing;
-- ==============================================================================
