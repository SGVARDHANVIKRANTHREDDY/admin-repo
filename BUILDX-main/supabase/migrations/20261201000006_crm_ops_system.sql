-- =============================================================================
-- 0006 · CRM, support tickets, media, audit log, system tables
-- =============================================================================

-- -------------------------------------------------------------------- CRM --
create table public.crm_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'company' check (kind in ('company', 'college', 'community', 'government', 'other')),
  website text,
  notes text,
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.crm_organizations (id) on delete set null,
  full_name text not null,
  email text unique check (email = lower(email)),
  phone text,
  kind text not null default 'partner' check (kind in ('alumni', 'recruiter', 'partner', 'sponsor', 'judge', 'mentor', 'other')),
  job_title text,
  tags text[] not null default '{}',
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.crm_contacts (organization_id);

alter table public.inbox_threads
  add constraint inbox_threads_contact_fk foreign key (contact_id) references public.crm_contacts (id) on delete set null;
alter table public.email_messages
  add constraint email_messages_contact_fk foreign key (contact_id) references public.crm_contacts (id) on delete set null;

create table public.crm_pipelines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'sponsorship' check (kind in ('sponsorship', 'partnership', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.crm_stages (
  id uuid primary key default gen_random_uuid(),
  pipeline_id uuid not null references public.crm_pipelines (id) on delete cascade,
  name text not null,
  position int not null default 0,
  probability int not null default 0 check (probability between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_stages (pipeline_id, position);

create table public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  pipeline_id uuid not null references public.crm_pipelines (id) on delete cascade,
  stage_id uuid not null references public.crm_stages (id) on delete restrict,
  organization_id uuid references public.crm_organizations (id) on delete set null,
  contact_id uuid references public.crm_contacts (id) on delete set null,
  title text not null,
  value numeric(12, 2) not null default 0,
  currency text not null default 'INR',
  status public.deal_status not null default 'open',
  owner_id uuid references public.profiles (id) on delete set null,
  next_step text,
  expected_close date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_deals (pipeline_id, stage_id);
create index on public.crm_deals (organization_id);
create index on public.crm_deals (contact_id);

create table public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('call', 'meeting', 'email', 'note', 'event')),
  subject text not null,
  body text,
  contact_id uuid references public.crm_contacts (id) on delete cascade,
  deal_id uuid references public.crm_deals (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_activities (contact_id, occurred_at desc);
create index on public.crm_activities (deal_id);

create table public.crm_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  due_at timestamptz,
  done_at timestamptz,
  assignee_id uuid references public.profiles (id) on delete set null,
  contact_id uuid references public.crm_contacts (id) on delete cascade,
  deal_id uuid references public.crm_deals (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_tasks (assignee_id, due_at) where done_at is null;

create table public.crm_notes (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.crm_contacts (id) on delete cascade,
  deal_id uuid references public.crm_deals (id) on delete cascade,
  body text not null,
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_notes (contact_id);

-- ------------------------------------------------------------ operations --
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  subject text not null,
  status public.ticket_status not null default 'open',
  priority public.ticket_priority not null default 'normal',
  source text not null default 'portal' check (source in ('portal', 'email', 'web')),
  requester_id uuid references public.profiles (id) on delete set null,
  requester_email text not null,
  assignee_id uuid references public.profiles (id) on delete set null,
  thread_id uuid references public.inbox_threads (id) on delete set null,
  sla_due_at timestamptz not null default now() + interval '48 hours',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.support_tickets (status, sla_due_at);
create index on public.support_tickets (requester_id);
create index on public.support_tickets (assignee_id);

alter table public.inbox_threads
  add constraint inbox_threads_ticket_fk foreign key (ticket_id) references public.support_tickets (id) on delete set null;

create table public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.ticket_messages (ticket_id, created_at);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('public', 'private')),
  key text not null unique,
  content_type text not null,
  size int not null,
  width int,
  height int,
  uploaded_by uuid references public.profiles (id) on delete set null,
  ref_table text,
  ref_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.media_assets (ref_table, ref_id);
create index on public.media_assets (uploaded_by);

-- ---------------------------------------------------------------- system --
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_email text,
  impersonator_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (entity_type, entity_id);
create index on public.audit_logs (actor_id, created_at desc);
create index on public.audit_logs (created_at desc);

-- Audit rows are append-only, even for admins.
create or replace function public.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only' using errcode = '42501';
end;
$$;
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function public.audit_logs_immutable();

create table public.feature_flags (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  description text,
  enabled boolean not null default false,
  environments text[] not null default '{local,staging,production}',
  roles public.app_role[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  prefix text not null unique,
  hashed_key text not null,
  scopes text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  events text[] not null default '{}',
  secret_hash text not null,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.job_runs (job, started_at desc);

-- Dashboard KPIs in one round trip (respects the caller's department scope).
create or replace function public.admin_dashboard_stats()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select case when not authz.has_permission('dashboard:read') then null else jsonb_build_object(
    'students', (select count(*) from public.profiles p join public.user_roles ur on ur.user_id = p.id and ur.role = 'student' where p.deleted_at is null),
    'projects', (select count(*) from public.projects where deleted_at is null),
    'pendingReview', (select count(*) from public.projects where status in ('submitted', 'under_review') and deleted_at is null),
    'published', (select count(*) from public.projects where status in ('published', 'featured') and deleted_at is null),
    'slaBreaches', (select count(*) from public.projects where status in ('submitted', 'under_review') and submitted_at < now() - interval '72 hours'),
    'openTickets', (select count(*) from public.support_tickets where status in ('open', 'pending')),
    'unreadInbox', (select count(*) from public.inbox_threads where status = 'open' and not is_spam),
    'byStatus', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.projects where deleted_at is null group by status) s),
    'byDepartment', (
      select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'name', d.name, 'projects', coalesce(x.n, 0), 'published', coalesce(x.pub, 0)) order by coalesce(x.n, 0) desc), '[]'::jsonb)
      from public.departments d
      left join (
        select department_id, count(*) n, count(*) filter (where status in ('published', 'featured')) pub
        from public.projects where deleted_at is null group by department_id
      ) x on x.department_id = d.id
    ),
    'registrations', (
      select coalesce(jsonb_agg(jsonb_build_object('week', to_char(w, 'DD Mon'), 'count', coalesce(n, 0)) order by w), '[]'::jsonb)
      from generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') w
      left join (select date_trunc('week', created_at) wk, count(*) n from public.profiles group by 1) r on r.wk = w
    )
  ) end;
$$;
revoke execute on function public.admin_dashboard_stats() from anon;
grant execute on function public.admin_dashboard_stats() to authenticated;

-- Public showcase stats (home page).
create or replace function public.public_stats()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'projects', (select count(*) from public.projects where status in ('published', 'featured') and deleted_at is null),
    'makers', (select count(distinct pm.profile_id) from public.project_members pm join public.projects p on p.id = pm.project_id where p.status in ('published', 'featured')),
    'departments', (select count(*) from public.departments where is_active)
  );
$$;
grant execute on function public.public_stats() to anon, authenticated;

select public.attach_updated_at_triggers();
