-- Add student-owned profile records not already represented by existing tables.
-- This migration is additive. Existing tables such as skills/profile_skills and tags
-- are reused rather than duplicated.

create table if not exists public.professional_links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('github', 'linkedin', 'portfolio', 'website', 'other')),
  url text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, kind)
);
create index if not exists professional_links_profile_idx
  on public.professional_links (profile_id);

create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  issuer text,
  credential_id text,
  credential_url text,
  issued_at date,
  expires_at date,
  document_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or issued_at is null or expires_at >= issued_at)
);
create index if not exists certifications_profile_idx
  on public.certifications (profile_id);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  issued_by text,
  awarded_at date,
  document_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists achievements_profile_idx
  on public.achievements (profile_id);

alter table public.professional_links enable row level security;
alter table public.certifications enable row level security;
alter table public.achievements enable row level security;

create policy "read own professional links" on public.professional_links
  for select to authenticated
  using (
    profile_id = auth.uid()
    or (is_public and exists (
      select 1
      from public.profiles p
      where p.id = professional_links.profile_id
        and p.visibility = 'public'
        and p.deleted_at is null
    ))
    or authz.has_permission('students:read')
  );
create policy "manage own professional links" on public.professional_links
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy "read own certifications" on public.certifications
  for select to authenticated
  using (
    profile_id = auth.uid()
    or authz.has_permission('certificates:read')
  );
create policy "manage own certifications" on public.certifications
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy "read own achievements" on public.achievements
  for select to authenticated
  using (
    profile_id = auth.uid()
    or authz.has_permission('students:read')
  );
create policy "manage own achievements" on public.achievements
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

select public.attach_updated_at_triggers();
