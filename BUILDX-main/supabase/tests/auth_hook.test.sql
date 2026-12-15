-- Before User Created hook: college domain enforcement (pgTAP).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select is(public.hook_before_user_created('{"user": {"email": "new.student@svce.edu.in"}}'::jsonb), '{}'::jsonb,
  'exact college domain is allowed');
select is(public.hook_before_user_created('{"user": {"email": "STUDENT@SVCE.EDU.IN"}}'::jsonb), '{}'::jsonb,
  'college email matching is case-insensitive');
select is((public.hook_before_user_created('{"user": {"email": "x@cse.svce.edu.in"}}'::jsonb) -> 'error' ->> 'http_code')::int, 403,
  'college subdomains are rejected');
select is((public.hook_before_user_created('{"user": {"email": "new.student@svce.ac.in"}}'::jsonb) -> 'error' ->> 'http_code')::int, 403,
  'legacy domain is rejected for student signup');
select is((public.hook_before_user_created('{"user": {"email": "someone@gmail.com"}}'::jsonb) -> 'error' ->> 'http_code')::int, 403,
  'external domain is rejected');
select is((public.hook_before_user_created('{"user": {"email": "a@evilsvce.edu.in.example.com"}}'::jsonb) -> 'error' ->> 'http_code')::int, 403,
  'look-alike domain is rejected');
select is((public.hook_before_user_created('{"user": {"email": "student@svce.edu.in@evil.example"}}'::jsonb) -> 'error' ->> 'http_code')::int, 403,
  'malformed address with the college domain in its middle is rejected');

insert into public.external_invites (email, role) values ('judge@example.org', 'partner');
select is(public.hook_before_user_created('{"user": {"email": "judge@example.org"}}'::jsonb), '{}'::jsonb,
  'invited external email is allowed');

select * from finish();
rollback;
