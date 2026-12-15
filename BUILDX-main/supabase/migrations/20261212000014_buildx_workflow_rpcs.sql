-- Explicit workflow RPCs for signup validation and project/revision actions.
-- Existing transition_project_status remains the sole project status state machine.

create or replace function public.validate_buildx_signup(
  p_email text,
  p_full_name text,
  p_roll_number text,
  p_phone_number text
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_roll text := upper(trim(coalesce(p_roll_number, '')));
begin
  if v_email !~ '^[^@[:space:]]+@svce[.]edu[.]in$' then
    return jsonb_build_object('valid', false, 'error', 'Use a verified @svce.edu.in email address.');
  end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 2 then
    return jsonb_build_object('valid', false, 'error', 'Enter a valid full name.');
  end if;
  if v_roll !~ '^[A-Z0-9-]{6,32}$' then
    return jsonb_build_object('valid', false, 'error', 'Enter a valid SVCE roll number.');
  end if;
  if trim(coalesce(p_phone_number, '')) !~ '^(\+91)?[6-9][0-9]{9}$' then
    return jsonb_build_object('valid', false, 'error', 'Enter a valid Indian mobile number.');
  end if;
  if exists (
    select 1
    from public.profiles
    where lower(email) = v_email
  ) then
    return jsonb_build_object('valid', false, 'error', 'An account already exists for this email.');
  end if;
  if exists (
    select 1
    from public.profiles
    where roll_number = v_roll
    union all
    select 1
    from public.student_registry
    where roll_number = v_roll
  ) then
    return jsonb_build_object('valid', false, 'error', 'This roll number is already registered.');
  end if;
  return jsonb_build_object(
    'valid', true,
    'email', v_email,
    'full_name', trim(p_full_name),
    'roll_number', v_roll,
    'phone_number', trim(p_phone_number)
  );
end if;
$$;
revoke execute on function public.validate_buildx_signup(text, text, text, text) from public;
grant execute on function public.validate_buildx_signup(text, text, text, text) to anon, authenticated;

create or replace function public.enforce_svce_email_domain(p_email text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select lower(trim(coalesce(p_email, ''))) ~ '^[^@[:space:]]+@svce[.]edu[.]in$';
$$;
revoke execute on function public.enforce_svce_email_domain(text) from public;
grant execute on function public.enforce_svce_email_domain(text) to anon, authenticated;

create or replace function public.verify_buildx_student(p_user_id uuid default auth.uid())
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if auth.role() <> 'service_role' and not authz.has_permission('students:write') then
    raise exception 'Missing permission students:write' using errcode = '42501';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_user_id
    and lower(email) ~ '^[^@[:space:]]+@svce[.]edu[.]in$';
  if not found then
    raise exception 'Eligible student profile not found' using errcode = 'P0002';
  end if;

  insert into public.user_roles (user_id, role)
  values (p_user_id, 'student')
  on conflict do nothing;

  insert into public.student_registry (profile_id, roll_number, verified_at, verification_method)
  select p_user_id,
         coalesce(v_profile.roll_number, 'PENDING-' || replace(p_user_id::text, '-', '')::text),
         now(),
         'svce_email'
  on conflict (profile_id) do update
  set verified_at = now(),
      verification_method = 'svce_email',
      updated_at = now();

  return jsonb_build_object('valid', true, 'user_id', p_user_id);
end if;
$$;
revoke execute on function public.verify_buildx_student(uuid) from public, anon;
grant execute on function public.verify_buildx_student(uuid) to authenticated, service_role;

create or replace function public.submit_buildx_project(p_project_id uuid)
returns public.projects
language plpgsql security definer
set search_path = ''
as $$
begin
  return public.transition_project_status(p_project_id, 'submitted');
end if;
$$;
revoke execute on function public.submit_buildx_project(uuid) from public, anon;
grant execute on function public.submit_buildx_project(uuid) to authenticated, service_role;

create or replace function public.review_buildx_project(
  p_project_id uuid,
  p_decision text,
  p_feedback text default null,
  p_required_changes jsonb default '[]'::jsonb
)
returns public.projects
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project public.projects;
  v_decision text := lower(trim(coalesce(p_decision, '')));
  v_status public.project_status;
  v_rubric_id uuid;
begin
  if v_decision not in ('approve', 'request_revision', 'reject') then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  if not authz.has_permission('projects:review') then
    raise exception 'Missing permission projects:review' using errcode = '42501';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
  for update;
  if not found then raise exception 'Project not found' using errcode = 'P0002'; end if;
  if not authz.has_permission('projects:review', v_project.department_id) then
    raise exception 'Missing department review permission' using errcode = '42501';
  end if;

  select id into v_rubric_id
  from public.review_rubrics
  where is_active
  order by version desc
  limit 1;
  if v_rubric_id is null then raise exception 'No active review rubric is configured' using errcode = 'P0001'; end if;

  insert into public.project_reviews (
    project_id, reviewer_id, rubric_id, decision, feedback, required_changes
  ) values (
    p_project_id, auth.uid(), v_rubric_id, v_decision,
    p_feedback, coalesce(p_required_changes, '[]'::jsonb)
  );

  if v_decision = 'request_revision' then
    v_status := 'revision_required';
  elsif v_decision = 'approve' then
    if not authz.has_permission('projects:approve', v_project.department_id) then
      raise exception 'Missing permission projects:approve' using errcode = '42501';
    end if;
    v_status := 'approved';
  else
    if not authz.has_permission('projects:approve', v_project.department_id) then
      raise exception 'Missing permission projects:approve' using errcode = '42501';
    end if;
    v_status := 'rejected';
  end if;

  return public.transition_project_status(p_project_id, v_status, p_feedback);
end;
$$;
revoke execute on function public.review_buildx_project(uuid, text, text, jsonb) from public, anon;
grant execute on function public.review_buildx_project(uuid, text, text, jsonb) to authenticated, service_role;

create or replace function public.respond_to_project_change_request(
  p_request_id uuid,
  p_message text,
  p_document_urls jsonb default '[]'::jsonb
)
returns public.project_change_responses
language plpgsql security definer
set search_path = ''
as $$
declare
  v_request public.project_change_requests;
  v_response public.project_change_responses;
begin
  select * into v_request
  from public.project_change_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'Change request not found' using errcode = 'P0002'; end if;
  if v_request.status <> 'open' then raise exception 'Change request is closed' using errcode = '22023'; end if;
  if not authz.is_project_member(v_request.project_id) then
    raise exception 'Only a project member can respond' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_message, ''))) < 1 then
    raise exception 'Response message is required' using errcode = '22023';
  end if;

  insert into public.project_change_responses (
    request_id, responder_id, message, document_urls
  ) values (
    p_request_id, auth.uid(), trim(p_message), coalesce(p_document_urls, '[]'::jsonb)
  ) returning * into v_response;

  update public.project_change_requests
  set status = 'responded', updated_at = now()
  where id = p_request_id;

  perform public.transition_project_status(v_request.project_id, 'submitted');
  return v_response;
end;
$$;
revoke execute on function public.respond_to_project_change_request(uuid, text, jsonb) from public, anon;
grant execute on function public.respond_to_project_change_request(uuid, text, jsonb) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text := lower(new.email);
  v_invite public.external_invites;
  v_institution uuid;
  v_roll text := upper(trim(coalesce(new.raw_user_meta_data ->> 'roll_number', '')));
  v_phone text := trim(coalesce(new.raw_user_meta_data ->> 'phone_number', ''));
begin
  select d.institution_id into v_institution
  from public.allowed_email_domains d
  where d.is_active and split_part(v_email, '@', 2) = d.domain
  limit 1;

  select * into v_invite
  from public.external_invites i
  where i.email = v_email and i.accepted_at is null;

  insert into public.profiles (
    id, email, full_name, avatar_url, institution_id, is_external, roll_number
  ) values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    v_institution,
    v_invite.id is not null and v_institution is null,
    nullif(v_roll, '')
  )
  on conflict (id) do update
  set full_name = coalesce(excluded.full_name, public.profiles.full_name),
      roll_number = coalesce(excluded.roll_number, public.profiles.roll_number);

  if v_invite.id is not null then
    insert into public.user_roles (user_id, role)
    values (new.id, v_invite.role)
    on conflict do nothing;
    update public.external_invites set accepted_at = now() where id = v_invite.id;
  else
    insert into public.user_roles (user_id, role)
    values (new.id, 'student')
    on conflict do nothing;

    if v_roll <> '' then
      insert into public.student_registry (
        profile_id, roll_number, phone_number, institution_id, verified_at, verification_method
      ) values (
        new.id, v_roll, nullif(v_phone, ''), v_institution, now(), 'svce_email'
      )
      on conflict (profile_id) do update
      set roll_number = excluded.roll_number,
          phone_number = coalesce(excluded.phone_number, public.student_registry.phone_number),
          institution_id = excluded.institution_id,
          verified_at = now(),
          verification_method = 'svce_email',
          updated_at = now();
    end if;
  end if;

  return new;
end;
$$;
