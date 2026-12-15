-- =============================================================================
-- 0004 · Networking, events, CMS content, certificates, badges
-- =============================================================================

-- ------------------------------------------------------------- networking --
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'follow' check (kind in ('follow', 'connect')),
  status text not null default 'accepted' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (follower_id, following_id, kind),
  check (follower_id <> following_id)
);
create index on public.connections (following_id);

create table public.endorsements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  endorser_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, skill_id, endorser_id),
  check (profile_id <> endorser_id)
);
create index on public.endorsements (endorser_id);

-- "Looking for teammates" board.
create table public.collab_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  skills text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.collab_posts (author_id);
create index on public.collab_posts (status, created_at desc);

-- ----------------------------------------------------------------- events --
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  type public.event_type not null default 'other',
  summary text,
  description_html text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  venue text,
  is_online boolean not null default false,
  capacity int check (capacity > 0),
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  cover_url text,
  status public.content_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at >= starts_at)
);
create index on public.events (status, starts_at);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  status public.registration_status not null default 'registered',
  ticket_code text not null unique default encode(extensions.gen_random_bytes(9), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, profile_id)
);
create index on public.event_registrations (profile_id);

create table public.event_checkins (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.event_registrations (id) on delete cascade,
  checked_in_by uuid references public.profiles (id) on delete set null,
  checked_in_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body_html text not null,
  -- { "departments": [uuid], "years": [int], "roles": [app_role] } — empty means everyone
  audience jsonb not null default '{}'::jsonb,
  status public.content_status not null default 'draft',
  publish_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.announcements (status, publish_at desc);

create table public.content_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  -- Homepage sections & page blocks editable without deploy.
  blocks jsonb not null default '[]'::jsonb,
  body_html text,
  status public.content_status not null default 'draft',
  publish_at timestamptz,
  seo_title text,
  seo_description text,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  body_html text not null default '',
  cover_url text,
  author_id uuid references public.profiles (id) on delete set null,
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.posts (status, published_at desc);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer_html text not null,
  category text not null default 'general',
  position int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  website text,
  tier text not null default 'community' check (tier in ('platinum', 'gold', 'silver', 'community')),
  position int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------- certificates --
create table public.certificate_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  background_url text,
  width int not null default 842,
  height int not null default 595,
  -- [{ "key": "recipient_name", "x": 421, "y": 260, "fontSize": 32, "align": "center" }, …]
  fields jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  template_id uuid not null references public.certificate_templates (id) on delete restrict,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  recipient_name text not null,
  title text not null,
  event_id uuid references public.events (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  hash text not null,
  pdf_key text,
  status public.certificate_status not null default 'valid',
  issued_by uuid references public.profiles (id) on delete set null,
  issued_at timestamptz not null default now(),
  emailed_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text,
  revoked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.certificates (recipient_id);
create index on public.certificates (event_id);
create index on public.certificates (project_id);

create table public.certificate_verifications (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates (id) on delete cascade,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.certificate_verifications (certificate_id, created_at desc);

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  icon_url text,
  criteria jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete cascade,
  awarded_by uuid references public.profiles (id) on delete set null,
  awarded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (profile_id, badge_id)
);
create index on public.user_badges (badge_id);

-- Public verification: returns only what the verify page shows, and logs the lookup.
create or replace function public.verify_certificate(p_code text, p_ip_hash text default null, p_user_agent text default null)
returns table (
  code text,
  recipient_name text,
  title text,
  issued_at timestamptz,
  status public.certificate_status,
  revoked_at timestamptz,
  event_title text,
  project_title text,
  hash text
)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select c.id into v_id from public.certificates c where c.code = upper(p_code);
  if v_id is null then
    return;
  end if;
  insert into public.certificate_verifications (certificate_id, ip_hash, user_agent)
  values (v_id, p_ip_hash, left(p_user_agent, 300));

  return query
  select c.code, c.recipient_name, c.title, c.issued_at, c.status, c.revoked_at, e.title, p.title, c.hash
  from public.certificates c
  left join public.events e on e.id = c.event_id
  left join public.projects p on p.id = c.project_id
  where c.id = v_id;
end;
$$;
grant execute on function public.verify_certificate(text, text, text) to anon, authenticated;

select public.attach_updated_at_triggers();
