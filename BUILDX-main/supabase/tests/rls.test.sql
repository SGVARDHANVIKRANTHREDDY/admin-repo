-- RLS acceptance tests (pgTAP). Run with `pnpm db:test` after `pnpm db:reset`.
-- Pattern per actor: reset role → set JWT claims → set local role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into public.project_comments (project_id, author_id, body, is_internal)
values
  (md5('project:2')::uuid, md5('user:student02@svce.edu.in')::uuid, 'ECE internal test note', true),
  (md5('project:6')::uuid, md5('user:student06@svce.edu.in')::uuid, 'CSE internal test note', true);

-- ---------------------------------------------------------------- student01
reset role;
select set_config('request.jwt.claims', json_build_object('sub', md5('user:student01@svce.edu.in')::uuid, 'email', 'student01@svce.edu.in', 'role', 'authenticated')::text, true);
set local role authenticated;

-- project:1 is a solo DRAFT owned by student01 (see seed.sql)
select is((select count(*)::int from public.projects where id = md5('project:1')::uuid), 1, 'owner sees own draft');
select is((select count(*)::int from public.inbox_threads), 0, 'students cannot read the shared inbox');
select throws_ok(
  $$ update public.projects set status = 'approved' where id = md5('project:1')::uuid $$,
  '42501', null, 'direct status update is blocked');
-- project:3 is under_review; a student must not be able to approve it.
select throws_ok(
  $$ select public.transition_project_status(md5('project:3')::uuid, 'approved') $$,
  '42501', null, 'student cannot approve via RPC');

-- ---------------------------------------------------------------- student03
reset role;
select set_config('request.jwt.claims', json_build_object('sub', md5('user:student03@svce.edu.in')::uuid, 'email', 'student03@svce.edu.in', 'role', 'authenticated')::text, true);
set local role authenticated;

select is((select count(*)::int from public.projects where id = md5('project:1')::uuid), 0, 'another student cannot see a draft');
select ok((select count(*) from public.projects where status in ('published', 'featured')) > 0, 'students see published projects');

-- --------------------------------------------------------------------- anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select is((select count(*)::int from public.projects where status not in ('published', 'featured')), 0, 'anon sees only published projects');
select is((select count(*)::int from public.profiles), 0, 'anon cannot read the profiles table');
select ok((select count(*) from public.public_profiles) > 0, 'anon can read the public_profiles view');
select throws_ok(
  $$ select public.admin_dashboard_stats() $$,
  '42501', null, 'anon cannot execute the admin dashboard stats RPC');

-- ------------------------------------------------------------------ HOD CSE
reset role;
select set_config('request.jwt.claims', json_build_object('sub', md5('user:hod.cse@svce.edu.in')::uuid, 'email', 'hod.cse@svce.edu.in', 'role', 'authenticated')::text, true);
set local role authenticated;

select ok(
  (select count(*) from public.projects p join public.departments d on d.id = p.department_id
    where d.code = 'CSE' and p.status not in ('published', 'featured')) > 0,
  'HOD sees unpublished projects in own department');
select is(
  (select count(*)::int from public.projects p join public.departments d on d.id = p.department_id
    where d.code <> 'CSE' and p.status not in ('published', 'featured')),
  0, 'HOD cannot see unpublished projects outside own department');
select is(
  (public.admin_dashboard_stats() ->> 'projects')::int,
  (select count(*)::int from public.projects p join public.departments d on d.id = p.department_id where d.code = 'CSE'),
  'HOD dashboard project total is limited to own department');
select is(jsonb_array_length(public.admin_dashboard_stats() -> 'byDepartment'), 1,
  'HOD dashboard department chart includes only own department');
select is(public.admin_dashboard_stats() ->> 'unreadInbox', null::text,
  'HOD dashboard does not reveal inbox totals without email permission');
select is((select count(*)::int from public.team_invites where project_id = md5('project:2')::uuid), 0,
  'HOD cannot read invites for another department');
select is((select count(*)::int from public.team_members where team_id = md5('team:2')::uuid), 0,
  'HOD cannot read team members for another department');
select is((select count(*)::int from public.project_comments where project_id = md5('project:2')::uuid), 0,
  'HOD cannot read internal comments for another department');
select is((select count(*)::int from public.project_comments where project_id = md5('project:6')::uuid), 1,
  'HOD can read internal comments in own department');
select throws_ok(
  $$ insert into public.project_comments (project_id, author_id, body, is_internal)
     values (md5('project:2')::uuid, auth.uid(), 'cross-department note', true) $$,
  '42501', null, 'HOD cannot add a review comment outside own department');

-- -------------------------------------------------------------------- admin
reset role;
select set_config('request.jwt.claims', json_build_object('sub', md5('user:admin@svce.edu.in')::uuid, 'email', 'admin@svce.edu.in', 'role', 'authenticated')::text, true);
set local role authenticated;

select ok((select count(*) from public.inbox_threads) > 0, 'admin reads the shared inbox');
select throws_ok(
  $$ insert into public.external_invites (email, role) values ('new.admin@example.org', 'admin') $$,
  '42501', null, 'admin without roles:write cannot invite another administrator');
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values (auth.uid(), 'super_admin') $$,
  '42501', null, 'admin without roles:write cannot grant a superadmin role');

reset role;
select * from finish();
rollback;
