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

  if v_email ~ '^[^@[:space:]]+@svce[.]edu[.]in$' then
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

create or replace function public.enforce_student_email_domain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  if v_email ~ '^[^@[:space:]]+@svce[.]edu[.]in$' then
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

  if new.role = 'student'
    and lower(trim(coalesce(new.email, ''))) !~ '^[^@[:space:]]+@svce[.]edu[.]in$' then
    raise exception 'Student invitations require an @svce.edu.in email address'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_invitation_role_permissions() from public, anon, authenticated;

drop policy if exists "read team members" on public.team_members;
create policy "read team members" on public.team_members for select to authenticated
  using (
    authz.is_team_member(team_id)
    or exists (
      select 1
      from public.teams t
      where t.id = team_id
        and authz.has_permission('teams:read', t.department_id)
    )
  );

drop policy if exists "member leaves team" on public.team_members;
create policy "member leaves team" on public.team_members for delete to authenticated
  using (
    profile_id = auth.uid()
    or exists (
      select 1
      from public.teams t
      where t.id = team_id
        and authz.has_permission('teams:write', t.department_id)
    )
  );

drop policy if exists "read invites" on public.team_invites;
create policy "read invites" on public.team_invites for select to authenticated
  using (
    email = authz.my_email()
    or invited_by = auth.uid()
    or authz.is_team_member(team_id)
    or exists (
      select 1
      from public.teams t
      where t.id = team_id
        and authz.has_permission('teams:read', t.department_id)
    )
  );

drop policy if exists "read comments" on public.project_comments;
create policy "read comments" on public.project_comments for select to authenticated
  using (
    (not is_internal and authz.is_project_member(project_id))
    or exists (
      select 1
      from public.projects p
      where p.id = project_id
        and authz.has_permission('projects:review', p.department_id)
    )
  );

drop policy if exists "write comments" on public.project_comments;
create policy "write comments" on public.project_comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      authz.is_project_member(project_id)
      or exists (
        select 1
        from public.projects p
        where p.id = project_id
          and authz.has_permission('projects:review', p.department_id)
      )
    )
  );

drop policy if exists "read scores" on public.review_scores;
create policy "read scores" on public.review_scores for select to authenticated
  using (
    exists (
      select 1
      from public.project_reviews r
      where r.id = review_id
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

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_dashboard_global boolean;
  v_dashboard_departments uuid[];
  v_tickets_global boolean;
  v_ticket_departments uuid[];
  v_email_global boolean;
begin
  select
    coalesce(bool_or(ur.department_id is null), false),
    coalesce(array_agg(distinct ur.department_id) filter (where ur.department_id is not null), '{}'::uuid[])
  into v_dashboard_global, v_dashboard_departments
  from public.user_roles ur
  join public.role_permissions rp on rp.role = ur.role
  where ur.user_id = auth.uid()
    and rp.permission = 'dashboard:read';

  if not v_dashboard_global and cardinality(v_dashboard_departments) = 0 then
    return null;
  end if;

  select
    coalesce(bool_or(ur.department_id is null), false),
    coalesce(array_agg(distinct ur.department_id) filter (where ur.department_id is not null), '{}'::uuid[])
  into v_tickets_global, v_ticket_departments
  from public.user_roles ur
  join public.role_permissions rp on rp.role = ur.role
  where ur.user_id = auth.uid()
    and rp.permission = 'tickets:read';

  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid()
      and ur.department_id is null
      and rp.permission = 'email:read'
  ) into v_email_global;

  return jsonb_build_object(
    'students', (
      select count(*)
      from public.profiles p
      join public.user_roles student_role
        on student_role.user_id = p.id and student_role.role = 'student'
      where p.deleted_at is null
        and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
    ),
    'projects', (
      select count(*)
      from public.projects p
      where p.deleted_at is null
        and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
    ),
    'pendingReview', (
      select count(*)
      from public.projects p
      where p.status in ('submitted', 'under_review')
        and p.deleted_at is null
        and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
    ),
    'published', (
      select count(*)
      from public.projects p
      where p.status in ('published', 'featured')
        and p.deleted_at is null
        and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
    ),
    'slaBreaches', (
      select count(*)
      from public.projects p
      where p.status in ('submitted', 'under_review')
        and p.submitted_at < now() - interval '72 hours'
        and p.deleted_at is null
        and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
    ),
    'openTickets', case
      when v_tickets_global then (
        select count(*) from public.support_tickets where status in ('open', 'pending')
      )
      when cardinality(v_ticket_departments) > 0 then (
        select count(*)
        from public.support_tickets t
        join public.profiles p on p.id = t.requester_id
        where t.status in ('open', 'pending')
          and p.department_id = any(v_ticket_departments)
      )
      else null
    end,
    'unreadInbox', case
      when v_email_global then (
        select count(*) from public.inbox_threads where status = 'open' and not is_spam
      )
      else null
    end,
    'byStatus', (
      select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
      from (
        select p.status, count(*) as n
        from public.projects p
        where p.deleted_at is null
          and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
        group by p.status
      ) s
    ),
    'byDepartment', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'code', d.code,
            'name', d.name,
            'projects', coalesce(x.n, 0),
            'published', coalesce(x.pub, 0)
          )
          order by coalesce(x.n, 0) desc
        ),
        '[]'::jsonb
      )
      from public.departments d
      left join (
        select
          p.department_id,
          count(*) as n,
          count(*) filter (where p.status in ('published', 'featured')) as pub
        from public.projects p
        where p.deleted_at is null
          and (v_dashboard_global or p.department_id = any(v_dashboard_departments))
        group by p.department_id
      ) x on x.department_id = d.id
      where v_dashboard_global or d.id = any(v_dashboard_departments)
    ),
    'registrations', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('week', to_char(w.week_start, 'DD Mon'), 'count', coalesce(r.n, 0))
          order by w.week_start
        ),
        '[]'::jsonb
      )
      from generate_series(
        date_trunc('week', now()) - interval '7 weeks',
        date_trunc('week', now()),
        interval '1 week'
      ) as w(week_start)
      left join (
        select date_trunc('week', p.created_at) as week_start, count(*) as n
        from public.profiles p
        where v_dashboard_global or p.department_id = any(v_dashboard_departments)
        group by 1
      ) r on r.week_start = w.week_start
    )
  );
end;
$$;

revoke execute on function public.admin_dashboard_stats() from public, anon;
grant execute on function public.admin_dashboard_stats() to authenticated;
