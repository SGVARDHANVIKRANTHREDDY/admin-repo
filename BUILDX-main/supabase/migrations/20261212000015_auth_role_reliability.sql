-- Repair and harden authentication role/profile provisioning.
-- This migration is additive and does not modify or delete existing records.

create or replace function public.get_my_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'role', ur.role,
        'department_id', ur.department_id,
        'institution_id', ur.institution_id,
        'permissions', coalesce((
          select jsonb_agg(rp.permission)
          from public.role_permissions rp
          where rp.role = ur.role
        ), '[]'::jsonb)
      ))
      from public.user_roles ur
      where ur.user_id = auth.uid()
    ), '[]'::jsonb),
    'permissions', coalesce((
      select jsonb_agg(distinct rp.permission)
      from public.user_roles ur
      join public.role_permissions rp on rp.role = ur.role
      where ur.user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.get_my_access() from anon;
grant execute on function public.get_my_access() to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
  v_invite public.external_invites;
  v_institution uuid;
  v_full_name text := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name'
  );
  v_roll text := upper(trim(coalesce(new.raw_user_meta_data ->> 'roll_number', '')));
  v_phone text := trim(coalesce(new.raw_user_meta_data ->> 'phone_number', ''));
begin
  if v_email = '' then
    raise exception 'Auth user email is required';
  end if;

  select d.institution_id
  into v_institution
  from public.allowed_email_domains d
  where d.is_active
    and d.domain = split_part(v_email, '@', 2)
  limit 1;

  select *
  into v_invite
  from public.external_invites i
  where i.email = v_email
    and i.accepted_at is null
  limit 1;

  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    institution_id,
    is_external
  )
  values (
    new.id,
    v_email,
    v_full_name,
    new.raw_user_meta_data ->> 'avatar_url',
    v_institution,
    v_invite.id is not null and v_institution is null
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    institution_id = coalesce(excluded.institution_id, public.profiles.institution_id);

  if v_invite.id is not null then
    insert into public.user_roles (user_id, role)
    values (new.id, v_invite.role)
    on conflict do nothing;
    update public.external_invites
    set accepted_at = now(), updated_at = now()
    where id = v_invite.id;
  else
    insert into public.user_roles (user_id, role)
    values (new.id, 'student')
    on conflict do nothing;
  end if;

  if v_roll <> '' then
    insert into public.student_registry (
      profile_id,
      roll_number,
      phone_number,
      institution_id,
      verified_at,
      verification_method
    )
    values (
      new.id,
      v_roll,
      nullif(v_phone, ''),
      v_institution,
      now(),
      'svce_email'
    )
    on conflict (profile_id) do update
    set
      roll_number = excluded.roll_number,
      phone_number = coalesce(excluded.phone_number, public.student_registry.phone_number),
      institution_id = coalesce(excluded.institution_id, public.student_registry.institution_id),
      verified_at = now(),
      verification_method = 'svce_email',
      updated_at = now();

    update public.profiles
    set roll_number = v_roll,
        updated_at = now()
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
