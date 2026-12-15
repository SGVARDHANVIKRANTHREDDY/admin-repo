-- =============================================================================
-- 0003 · Teams, projects, reviews, taxonomy, showcase collections
-- =============================================================================

-- ------------------------------------------------------------------ teams --
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  department_id uuid references public.departments (id) on delete set null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.teams (department_id);
create index on public.teams (created_by);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, profile_id)
);
create index on public.team_members (profile_id);

create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  project_id uuid,
  email text not null check (email = lower(email)),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  status public.invite_status not null default 'pending',
  invited_by uuid not null references public.profiles (id) on delete cascade,
  responded_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index team_invites_one_pending on public.team_invites (team_id, email) where status = 'pending';
create index on public.team_invites (email);

-- --------------------------------------------------------------- taxonomy --
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  kind text not null default 'domain' check (kind in ('domain', 'category', 'award')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tech_stacks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- --------------------------------------------------------------- projects --
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 100),
  tagline text not null check (char_length(tagline) <= 160),
  problem text,
  solution text,
  impact text,
  kind public.project_kind not null default 'solo',
  status public.project_status not null default 'draft',
  owner_id uuid not null references public.profiles (id) on delete restrict,
  team_id uuid references public.teams (id) on delete set null,
  department_id uuid not null references public.departments (id) on delete restrict,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  assigned_reviewer_id uuid references public.profiles (id) on delete set null,
  repo_url text,
  repo_url_normalized text,
  demo_url text,
  video_url text,
  cover_url text,
  upvote_count int not null default 0,
  seo_title text,
  seo_description text,
  version int not null default 1,
  submitted_at timestamptz,
  approved_at timestamptz,
  published_at timestamptz,
  featured_at timestamptz,
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(tagline, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(problem, '') || ' ' || coalesce(solution, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.projects (owner_id);
create index on public.projects (team_id);
create index on public.projects (department_id, status);
create index on public.projects (status, published_at desc);
create index on public.projects (assigned_reviewer_id);
create index projects_search_idx on public.projects using gin (search);
create unique index projects_repo_unique on public.projects (repo_url_normalized)
  where repo_url_normalized is not null and deleted_at is null;

alter table public.team_invites
  add constraint team_invites_project_fk foreign key (project_id) references public.projects (id) on delete cascade;

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, profile_id)
);
create index on public.project_members (profile_id);

create table public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  storage_key text,
  url text not null,
  alt text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.project_media (project_id, position);

create table public.project_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null,
  url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.project_links (project_id);

create table public.project_tags (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, tag_id)
);
create index on public.project_tags (tag_id);

create table public.project_tech_stacks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  tech_stack_id uuid not null references public.tech_stacks (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, tech_stack_id)
);
create index on public.project_tech_stacks (tech_stack_id);

create table public.project_status_history (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  from_status public.project_status,
  to_status public.project_status not null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.project_status_history (project_id, created_at);

create table public.review_rubrics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version int not null default 1,
  is_active boolean not null default true,
  -- [{ "key": "innovation", "label": "Innovation", "weight": 0.25, "max": 10 }]
  criteria jsonb not null check (jsonb_typeof(criteria) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  rubric_id uuid not null references public.review_rubrics (id) on delete restrict,
  decision text not null check (decision in ('approve', 'request_revision', 'reject')),
  feedback text,
  required_changes jsonb not null default '[]'::jsonb,
  total_score numeric(5, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.project_reviews (project_id);
create index on public.project_reviews (reviewer_id);

create table public.review_scores (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.project_reviews (id) on delete cascade,
  criterion_key text not null,
  score int not null check (score between 0 and 10),
  created_at timestamptz not null default now(),
  unique (review_id, criterion_key)
);

create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.project_comments (project_id, created_at);

create table public.project_upvotes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, profile_id)
);
create index on public.project_upvotes (profile_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (collection_id, project_id)
);
create index on public.collection_items (project_id);

-- ---------------------------------------------------------- helpers --
create or replace function authz.is_project_member(p_project_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.project_members pm where pm.project_id = p_project_id and pm.profile_id = auth.uid()
  );
$$;

create or replace function authz.can_view_project(p_project_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and p.deleted_at is null
      and (
        p.status in ('published', 'featured')
        or authz.is_project_member(p.id)
        or authz.has_permission('projects:read', p.department_id)
      )
  );
$$;

create or replace function authz.is_team_member(p_team_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_members tm where tm.team_id = p_team_id and tm.profile_id = auth.uid());
$$;

grant execute on all functions in schema authz to anon, authenticated, service_role;

-- Status may only change through transition_project_status().
create or replace function public.guard_project_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('buildx.status_transition', true), '') <> 'on'
     and auth.role() <> 'service_role' then
    raise exception 'Project status can only change via transition_project_status()' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_project_status
  before update of status on public.projects
  for each row execute function public.guard_project_status();

-- The single, audited state machine for projects (mirrors PROJECT_TRANSITIONS in validators).
create or replace function public.transition_project_status(
  p_project_id uuid,
  p_to public.project_status,
  p_note text default null
)
returns public.projects
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project public.projects;
  v_from public.project_status;
  v_allowed public.project_status[];
  v_is_member boolean;
begin
  select * into v_project from public.projects where id = p_project_id and deleted_at is null for update;
  if not found then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  v_from := v_project.status;
  v_is_member := authz.is_project_member(p_project_id);

  v_allowed := case v_from
    when 'draft' then array['submitted', 'archived']
    when 'submitted' then array['under_review', 'draft']
    when 'under_review' then array['approved', 'revision_required', 'rejected']
    when 'revision_required' then array['submitted', 'archived']
    when 'approved' then array['published', 'archived']
    when 'published' then array['featured', 'archived']
    when 'featured' then array['published', 'archived']
    when 'rejected' then array['archived']
    else array[]::text[]
  end::public.project_status[];

  if not (p_to = any (v_allowed)) then
    raise exception 'Invalid transition % -> %', v_from, p_to using errcode = '22023';
  end if;

  -- Authorization per transition (service_role bypasses for jobs).
  if auth.role() <> 'service_role' then
    if p_to in ('submitted', 'draft') or (p_to = 'archived' and v_from in ('draft', 'revision_required')) then
      if not v_is_member then raise exception 'Only project members can do this' using errcode = '42501'; end if;
    elsif p_to in ('under_review', 'revision_required') then
      if not authz.has_permission('projects:review', v_project.department_id) then
        raise exception 'Missing permission projects:review' using errcode = '42501';
      end if;
    elsif p_to in ('approved', 'rejected') then
      if not authz.has_permission('projects:approve', v_project.department_id) then
        raise exception 'Missing permission projects:approve' using errcode = '42501';
      end if;
    elsif p_to in ('published', 'featured') or (p_to = 'archived') then
      if not authz.has_permission('projects:publish', v_project.department_id) then
        raise exception 'Missing permission projects:publish' using errcode = '42501';
      end if;
    end if;
  end if;

  perform set_config('buildx.status_transition', 'on', true);
  update public.projects
     set status = p_to,
         submitted_at = case when p_to = 'submitted' then now() else submitted_at end,
         approved_at = case when p_to = 'approved' then now() else approved_at end,
         published_at = case when p_to = 'published' and published_at is null then now() else published_at end,
         featured_at = case when p_to = 'featured' then now() when p_to = 'published' then null else featured_at end,
         version = case when p_to = 'submitted' and v_from = 'revision_required' then version + 1 else version end
   where id = p_project_id
   returning * into v_project;
  perform set_config('buildx.status_transition', 'off', true);

  insert into public.project_status_history (project_id, from_status, to_status, actor_id, note)
  values (p_project_id, v_from, p_to, auth.uid(), p_note);

  return v_project;
end;
$$;
revoke execute on function public.transition_project_status(uuid, public.project_status, text) from anon;
grant execute on function public.transition_project_status(uuid, public.project_status, text) to authenticated, service_role;

-- Keep upvote counters denormalised for fast sorting.
create or replace function public.sync_upvote_count()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.projects
     set upvote_count = (select count(*) from public.project_upvotes u where u.project_id = coalesce(new.project_id, old.project_id))
   where id = coalesce(new.project_id, old.project_id);
  return null;
end;
$$;
create trigger sync_upvote_count after insert or delete on public.project_upvotes
  for each row execute function public.sync_upvote_count();

-- Accept / decline a team invite by token (invitee must be signed in with the invited email).
create or replace function public.respond_team_invite(p_token text, p_accept boolean)
returns public.team_invites
language plpgsql security definer
set search_path = ''
as $$
declare
  v_invite public.team_invites;
begin
  select * into v_invite from public.team_invites where token = p_token for update;
  if not found or v_invite.status <> 'pending' then
    raise exception 'Invite not found or already used' using errcode = 'P0002';
  end if;
  if v_invite.expires_at < now() then
    update public.team_invites set status = 'expired' where id = v_invite.id;
    raise exception 'Invite has expired' using errcode = '22023';
  end if;
  if v_invite.email <> authz.my_email() then
    raise exception 'This invite was sent to a different email address' using errcode = '42501';
  end if;

  update public.team_invites
     set status = case when p_accept then 'accepted'::public.invite_status else 'declined'::public.invite_status end,
         responded_at = now()
   where id = v_invite.id
   returning * into v_invite;

  if p_accept then
    insert into public.team_members (team_id, profile_id, role) values (v_invite.team_id, auth.uid(), 'member')
      on conflict do nothing;
    if v_invite.project_id is not null then
      insert into public.project_members (project_id, profile_id, role) values (v_invite.project_id, auth.uid(), 'member')
        on conflict do nothing;
    end if;
  end if;
  return v_invite;
end;
$$;
revoke execute on function public.respond_team_invite(text, boolean) from anon;
grant execute on function public.respond_team_invite(text, boolean) to authenticated;

select public.attach_updated_at_triggers();
