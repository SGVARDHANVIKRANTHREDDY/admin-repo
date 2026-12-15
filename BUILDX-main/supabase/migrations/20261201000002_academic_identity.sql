-- =============================================================================
-- 0002 · Academic structure + identity + RBAC + auth hooks
-- =============================================================================

-- ---------------------------------------------------------------- academic --
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null unique,
  city text,
  website text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  name text not null,
  code text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, code)
);
create index on public.departments (institution_id);

create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  label text not null,
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, label)
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- identity --
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  full_name text,
  handle text unique check (handle ~ '^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$'),
  avatar_url text,
  bio text check (char_length(bio) <= 500),
  institution_id uuid references public.institutions (id) on delete set null,
  department_id uuid references public.departments (id) on delete set null,
  graduation_year int check (graduation_year between 2000 and 2100),
  roll_number text,
  github_url text,
  linkedin_url text,
  visibility public.profile_visibility not null default 'campus',
  open_to_collab boolean not null default false,
  status public.account_status not null default 'active',
  is_external boolean not null default false,
  consent_at timestamptz,
  onboarded_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.profiles (department_id);
create index on public.profiles (institution_id);
create index profiles_name_trgm on public.profiles using gin (full_name extensions.gin_trgm_ops);

create table public.profile_skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, skill_id)
);
create index on public.profile_skills (skill_id);

-- Only these domains can self-register (enforced by the Before User Created hook).
create table public.allowed_email_domains (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique check (domain = lower(domain)),
  institution_id uuid references public.institutions (id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Allowlist for external users (partners, recruiters, alumni, judges): invite-only.
create table public.external_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  role public.app_role not null default 'partner',
  invited_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- RBAC --
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  key public.app_role not null unique,
  name text not null,
  description text,
  is_system boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+:[a-z_]+$'),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role public.app_role not null references public.roles (key) on delete cascade,
  permission text not null references public.permissions (key) on delete cascade,
  created_at timestamptz not null default now(),
  unique (role, permission)
);
create index on public.role_permissions (permission);

-- Scoped role assignment: e.g. HOD scoped to a department.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null references public.roles (key),
  department_id uuid references public.departments (id) on delete cascade,
  institution_id uuid references public.institutions (id) on delete cascade,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, role, department_id)
);
create index on public.user_roles (user_id);
create index on public.user_roles (department_id);

create table public.sessions_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  event text not null,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.sessions_audit (user_id, created_at desc);

-- ------------------------------------------------------- authz helpers --
-- SECURITY DEFINER so policies can consult RBAC tables without recursive RLS.
create or replace function authz.has_role(p_role public.app_role)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = p_role);
$$;

create or replace function authz.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role in ('super_admin', 'admin')
  );
$$;

create or replace function authz.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role not in ('student', 'partner')
  );
$$;

-- True when the caller holds `p_permission`. If the granting role is department-scoped
-- and `p_department_id` is given, the scope must match.
create or replace function authz.has_permission(p_permission text, p_department_id uuid default null)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid()
      and rp.permission = p_permission
      and (ur.department_id is null or p_department_id is null or ur.department_id = p_department_id)
  );
$$;

create or replace function authz.my_email()
returns text
language sql stable
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

grant execute on all functions in schema authz to anon, authenticated, service_role;

-- RPC used by @buildx/auth to load the caller's effective permissions in one round trip.
create or replace function public.get_my_access()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'role', ur.role,
        'department_id', ur.department_id,
        'institution_id', ur.institution_id,
        'permissions', coalesce((select jsonb_agg(rp.permission) from public.role_permissions rp where rp.role = ur.role), '[]'::jsonb)
      ))
      from public.user_roles ur where ur.user_id = auth.uid()
    ), '[]'::jsonb),
    'permissions', coalesce((
      select jsonb_agg(distinct rp.permission)
      from public.user_roles ur join public.role_permissions rp on rp.role = ur.role
      where ur.user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.get_my_access() from anon;
grant execute on function public.get_my_access() to authenticated;

-- ------------------------------------------------------------ auth hooks --
-- Before User Created hook: the server-side source of truth for the college-domain rule.
-- Wire it in supabase/config.toml ([auth.hook.before_user_created]) and in the dashboard for prod.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
  v_domain text := split_part(v_email, '@', 2);
begin
  if v_email = '' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'An email address is required.'));
  end if;

  if exists (
    select 1 from public.allowed_email_domains d
    where d.is_active and (v_domain = d.domain or v_domain like '%.' || d.domain)
  ) then
    return '{}'::jsonb;
  end if;

  if exists (
    select 1 from public.external_invites i
    where i.email = v_email and i.accepted_at is null and i.expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'Please sign up with your college email address.')
  );
end;
$$;

-- Custom Access Token hook: adds roles + scopes to the JWT for cheap UI checks.
-- (RLS still checks the tables through authz.* so revoked roles take effect immediately.)
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_roles jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('role', ur.role, 'department_id', ur.department_id)), '[]'::jsonb)
    into v_roles
  from public.user_roles ur
  where ur.user_id = (event ->> 'user_id')::uuid;

  v_claims := jsonb_set(v_claims, '{app_roles}', v_roles);
  v_claims := jsonb_set(
    v_claims, '{is_staff}',
    to_jsonb(exists (select 1 from jsonb_array_elements(v_roles) r where r ->> 'role' not in ('student', 'partner')))
  );
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select on public.allowed_email_domains, public.external_invites, public.user_roles to supabase_auth_admin;

-- Create profile + default role whenever an auth user is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text := lower(new.email);
  v_invite public.external_invites;
  v_institution uuid;
begin
  select d.institution_id into v_institution
  from public.allowed_email_domains d
  where d.is_active and (split_part(v_email, '@', 2) = d.domain or split_part(v_email, '@', 2) like '%.' || d.domain)
  limit 1;

  select * into v_invite from public.external_invites i where i.email = v_email and i.accepted_at is null;

  insert into public.profiles (id, email, full_name, avatar_url, institution_id, is_external)
  values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    v_institution,
    v_invite.id is not null and v_institution is null
  )
  on conflict (id) do nothing;

  if v_invite.id is not null then
    insert into public.user_roles (user_id, role) values (new.id, v_invite.role) on conflict do nothing;
    update public.external_invites set accepted_at = now() where id = v_invite.id;
  else
    insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may edit their own profile, but never escalate protected columns.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not authz.has_permission('students:write') then
    new.email := old.email;
    new.status := old.status;
    new.is_external := old.is_external;
    new.institution_id := old.institution_id;
  end if;
  return new;
end;
$$;

create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

select public.attach_updated_at_triggers();
