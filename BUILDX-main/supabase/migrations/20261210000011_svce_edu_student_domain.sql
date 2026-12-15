-- Enforce the student institution domain in Supabase Auth itself.
-- This migration is additive and has not been applied to any database by this change.

update public.allowed_email_domains
set is_active = false, updated_at = now()
where domain <> 'svce.edu.in' and is_active;

insert into public.allowed_email_domains (domain, institution_id, is_active)
values (
  'svce.edu.in',
  (select id from public.institutions where short_name = 'SVCE'),
  true
)
on conflict (domain) do update
set institution_id = excluded.institution_id,
    is_active = true,
    updated_at = now();

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
begin
  if v_email = '' then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 400, 'message', 'An email address is required.')
    );
  end if;

  if split_part(v_email, '@', 2) = 'svce.edu.in' then
    return '{}'::jsonb;
  end if;

  if exists (
    select 1
    from public.external_invites i
    where i.email = v_email
      and i.role <> 'student'
      and i.accepted_at is null
      and i.expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'Use a verified @svce.edu.in email address to create a student account.'
    )
  );
end;
$$;

-- The Auth hook covers public signup. This trigger also protects account provisioning
-- paths that insert directly through the Supabase Auth admin API.
create or replace function public.enforce_student_email_domain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  if split_part(v_email, '@', 2) = 'svce.edu.in' then
    return new;
  end if;

  if exists (
    select 1
    from public.external_invites i
    where i.email = v_email
      and i.role <> 'student'
      and i.accepted_at is null
      and i.expires_at > now()
  ) then
    return new;
  end if;

  raise exception 'Student accounts require an @svce.edu.in email address'
    using errcode = '23514';
end;
$$;

revoke all on function public.enforce_student_email_domain() from public, anon, authenticated;

create trigger enforce_student_email_domain_before_insert
  before insert on auth.users
  for each row execute function public.enforce_student_email_domain();

create or replace function public.enforce_invitation_role_permissions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role <> 'partner'
    and auth.role() <> 'service_role'
    and not authz.has_permission('roles:write') then
    raise exception 'Only staff with roles:write can invite privileged accounts'
      using errcode = '42501';
  end if;

  if new.role = 'student' and split_part(lower(new.email), '@', 2) <> 'svce.edu.in' then
    raise exception 'Student invitations require an @svce.edu.in email address'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_invitation_role_permissions() from public, anon, authenticated;

create trigger enforce_invitation_role_permissions_before_write
  before insert or update of email, role on public.external_invites
  for each row execute function public.enforce_invitation_role_permissions();

grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
