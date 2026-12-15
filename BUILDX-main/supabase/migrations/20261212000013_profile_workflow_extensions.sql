-- Additive profile and project-information workflow support.
-- No existing tables or production rows are dropped or rewritten.

create unique index if not exists profiles_roll_number_unique
  on public.profiles (roll_number)
  where roll_number is not null;

create table if not exists public.student_registry (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  roll_number text not null unique,
  phone_number text,
  department_id uuid references public.departments (id) on delete set null,
  institution_id uuid references public.institutions (id) on delete set null,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  verified_at timestamptz,
  verification_method text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_registry_department_idx
  on public.student_registry (department_id);

create table if not exists public.education_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  institution_id uuid references public.institutions (id) on delete set null,
  department_id uuid references public.departments (id) on delete set null,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  degree text,
  start_year int check (start_year between 2000 and 2100),
  end_year int check (end_year between 2000 and 2100),
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_year is null or start_year is null or end_year >= start_year)
);
create index if not exists education_details_profile_idx
  on public.education_details (profile_id);

create table if not exists public.project_review_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  event_type text not null check (event_type in (
    'submitted',
    'review_started',
    'information_requested',
    'information_submitted',
    'approved',
    'rejected',
    'published'
  )),
  message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists project_review_events_project_idx
  on public.project_review_events (project_id, created_at desc);

create table if not exists public.project_change_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete restrict,
  review_id uuid references public.project_reviews (id) on delete set null,
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'open' check (status in ('open', 'responded', 'closed')),
  requested_at timestamptz not null default now(),
  due_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_change_requests_project_idx
  on public.project_change_requests (project_id, requested_at desc);

create table if not exists public.project_change_responses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.project_change_requests (id) on delete cascade,
  responder_id uuid not null references public.profiles (id) on delete restrict,
  message text not null check (char_length(message) between 1 and 5000),
  document_urls jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_change_responses_request_idx
  on public.project_change_responses (request_id, created_at);

alter table public.student_registry enable row level security;
alter table public.education_details enable row level security;
alter table public.project_review_events enable row level security;
alter table public.project_change_requests enable row level security;
alter table public.project_change_responses enable row level security;

create policy "read own student registry" on public.student_registry
  for select to authenticated
  using (profile_id = auth.uid() or authz.has_permission('students:read', department_id));
create policy "staff manage student registry" on public.student_registry
  for all to authenticated
  using (authz.has_permission('students:write', department_id))
  with check (authz.has_permission('students:write', department_id));

create policy "read own education" on public.education_details
  for select to authenticated
  using (profile_id = auth.uid() or authz.has_permission('students:read', department_id));
create policy "manage own education" on public.education_details
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy "review event visibility" on public.project_review_events
  for select to authenticated
  using (
    authz.is_project_member(project_id)
    or exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:read', p.department_id)
    )
  );
create policy "staff write review events" on public.project_review_events
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  );

create policy "change request visibility" on public.project_change_requests
  for select to authenticated
  using (
    authz.is_project_member(project_id)
    or exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  );
create policy "staff request changes" on public.project_change_requests
  for insert to authenticated
  with check (
    requested_by = auth.uid()
    and exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  );
create policy "staff close change requests" on public.project_change_requests
  for update to authenticated
  using (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  )
  with check (
    exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  );

create policy "change response visibility" on public.project_change_responses
  for select to authenticated
  using (
    exists (
      select 1
      from public.project_change_requests r
      where r.id = request_id
        and (
          authz.is_project_member(r.project_id)
          or exists (
            select 1
            from public.projects p
            where p.id = r.project_id
              and authz.has_permission('projects:review', p.department_id)
          )
        )
    )
  );
create policy "members respond to change requests" on public.project_change_responses
  for insert to authenticated
  with check (
    responder_id = auth.uid()
    and exists (
      select 1
      from public.project_change_requests r
      where r.id = request_id
        and r.status = 'open'
        and authz.is_project_member(r.project_id)
    )
  );

select public.attach_updated_at_triggers();
