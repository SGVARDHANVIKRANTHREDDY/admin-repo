-- =============================================================================
-- Demo seed for local + staging (`pnpm db:reset`). NEVER run against production.
--
-- Every seeded account signs in with email OTP (read codes at http://127.0.0.1:54324).
-- For local e2e/dev convenience they also share one password: BuildX@local-2026
--   superadmin@svce.edu.in  admin@svce.edu.in  principal@svce.edu.in  hod.cse@svce.edu.in
--   mentor.cse@svce.edu.in  reviewer@svce.edu.in  gdg.lead@svce.edu.in  partner@example.com
--   student01@svce.edu.in … student30@svce.edu.in
-- =============================================================================

set session_replication_role = default;
select set_config('buildx.status_transition', 'on', false);

-- Seeding must not send real emails / create notifications for historical rows.
alter table public.project_status_history disable trigger on_project_status_changed;
alter table public.team_invites disable trigger on_team_invite_created;

create or replace function pg_temp.seed_user(p_email text, p_name text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := md5('user:' || p_email)::uuid;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('BuildX@local-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name),
    now() - (random() * interval '120 days'), now(), '', '', '', ''
  ) on conflict (id) do nothing;

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now())
  on conflict do nothing;
  return v_id;
end;
$$;

create or replace function pg_temp.dept(p_code text)
returns uuid language sql as $$ select md5('dept:' || p_code)::uuid $$;

-- ---------------------------------------------------------- institutions --
insert into public.institutions (id, name, short_name, city, website) values
  ('00000000-0000-4000-8000-000000000002', 'Demo Institute of Technology', 'DIT', 'Chennai', 'https://example.edu')
on conflict do nothing;

insert into public.departments (id, institution_id, name, code) values
  (pg_temp.dept('CSE'), '00000000-0000-4000-8000-000000000001', 'Computer Science and Engineering', 'CSE'),
  (pg_temp.dept('IT'), '00000000-0000-4000-8000-000000000001', 'Information Technology', 'IT'),
  (pg_temp.dept('ECE'), '00000000-0000-4000-8000-000000000001', 'Electronics and Communication Engineering', 'ECE'),
  (pg_temp.dept('EEE'), '00000000-0000-4000-8000-000000000001', 'Electrical and Electronics Engineering', 'EEE'),
  (pg_temp.dept('MECH'), '00000000-0000-4000-8000-000000000001', 'Mechanical Engineering', 'MECH'),
  (pg_temp.dept('AIDS'), '00000000-0000-4000-8000-000000000001', 'Artificial Intelligence and Data Science', 'AIDS')
on conflict do nothing;

insert into public.academic_years (institution_id, label, starts_on, ends_on, is_current) values
  ('00000000-0000-4000-8000-000000000001', '2025-26', '2025-07-01', '2026-06-30', false),
  ('00000000-0000-4000-8000-000000000001', '2026-27', '2026-07-01', '2027-06-30', true)
on conflict do nothing;

insert into public.skills (name, slug)
select s, lower(regexp_replace(s, '[^a-zA-Z0-9]+', '-', 'g'))
from unnest(array['React', 'Next.js', 'TypeScript', 'Python', 'Flutter', 'Machine Learning', 'IoT', 'Embedded C',
                  'UI/UX', 'Postgres', 'Cloud', 'Computer Vision', 'Blockchain', 'Robotics', 'Android']) s
on conflict do nothing;

insert into public.tech_stacks (name, slug)
select s, lower(regexp_replace(s, '[^a-zA-Z0-9]+', '-', 'g'))
from unnest(array['Next.js', 'React Native', 'Flutter', 'Python', 'FastAPI', 'TensorFlow', 'PyTorch', 'Arduino',
                  'Raspberry Pi', 'Supabase', 'Firebase', 'Google Cloud', 'Node.js', 'Go', 'Rust']) s
on conflict do nothing;

insert into public.tags (name, slug, kind) values
  ('Healthcare', 'healthcare', 'domain'), ('Education', 'education', 'domain'), ('Sustainability', 'sustainability', 'domain'),
  ('Fintech', 'fintech', 'domain'), ('Smart Campus', 'smart-campus', 'domain'), ('Accessibility', 'accessibility', 'domain'),
  ('Hackathon Winner', 'hackathon-winner', 'award'), ('Project of the Month', 'project-of-the-month', 'award')
on conflict do nothing;

-- ------------------------------------------------------------------ users --
-- External partner must be on the allowlist before the account exists.
insert into public.external_invites (email, role, expires_at) values ('partner@example.com', 'partner', now() + interval '30 days')
on conflict do nothing;

do $$
declare
  v_id uuid;
  r record;
begin
  for r in select * from (values
    ('superadmin@svce.edu.in', 'Aarav Raman', 'super_admin', null),
    ('admin@svce.edu.in', 'Divya Krishnan', 'admin', null),
    ('principal@svce.edu.in', 'Dr. S. Ganesh', 'principal', null),
    ('hod.cse@svce.edu.in', 'Dr. Meena Sundar', 'hod', 'CSE'),
    ('mentor.cse@svce.edu.in', 'Prof. Karthik Iyer', 'faculty_mentor', 'CSE'),
    ('reviewer@svce.edu.in', 'Ananya Rao', 'reviewer', null),
    ('gdg.lead@svce.edu.in', 'Rohit Venkat', 'club_lead', null)
  ) as v(email, name, role, dept)
  loop
    v_id := pg_temp.seed_user(r.email, r.name);
    delete from public.user_roles where user_id = v_id and role = 'student';
    insert into public.user_roles (user_id, role, department_id)
    values (v_id, r.role::public.app_role, case when r.dept is null then null else pg_temp.dept(r.dept) end)
    on conflict do nothing;
    update public.profiles set onboarded_at = now(), consent_at = now(),
      department_id = case when r.dept is null then null else pg_temp.dept(r.dept) end
    where id = v_id;
  end loop;

  perform pg_temp.seed_user('partner@example.com', 'Priya Natarajan');
end;
$$;

-- 30 students spread across departments and years.
do $$
declare
  i int;
  v_id uuid;
  v_codes text[] := array['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'AIDS'];
  v_first text[] := array['Arjun','Kavya','Vikram','Sneha','Rahul','Lakshmi','Nikhil','Pooja','Siddharth','Harini',
                          'Varun','Ishita','Manoj','Deepika','Aditya','Shruti','Gokul','Nandini','Pranav','Keerthana',
                          'Surya','Aishwarya','Hari','Bhavya','Ashwin','Revathi','Naveen','Swathi','Dinesh','Madhumitha'];
  v_last text[] := array['Kumar','Ramesh','Srinivasan','Prakash','Subramanian','Balaji','Mohan','Chandran','Raghavan','Narayanan'];
  v_name text;
  v_email text;
begin
  for i in 1..30 loop
    v_name := v_first[i] || ' ' || v_last[1 + (i % 10)];
    v_email := format('student%s@svce.edu.in', lpad(i::text, 2, '0'));
    v_id := pg_temp.seed_user(v_email, v_name);
    update public.profiles set
      handle = lower(v_first[i]) || '-' || lpad(i::text, 2, '0'),
      department_id = pg_temp.dept(v_codes[1 + (i % 6)]),
      graduation_year = 2027 + (i % 4),
      roll_number = format('2023%s%s', v_codes[1 + (i % 6)], lpad(i::text, 3, '0')),
      bio = 'Builder at SVCE. Loves shipping side projects.',
      github_url = 'https://github.com/' || lower(v_first[i]) || i,
      visibility = case when i % 5 = 0 then 'campus'::public.profile_visibility else 'public'::public.profile_visibility end,
      open_to_collab = i % 3 = 0,
      onboarded_at = case when i = 30 then null else now() end,
      consent_at = now()
    where id = v_id;

    insert into public.profile_skills (profile_id, skill_id)
    select v_id, s.id from public.skills s order by md5(s.slug || i) limit 3
    on conflict do nothing;
  end loop;
end;
$$;

-- --------------------------------------------------------------- projects --
do $$
declare
  i int;
  v_project uuid;
  v_team uuid;
  v_owner uuid;
  v_mate uuid;
  v_status public.project_status;
  v_dept uuid;
  v_codes text[] := array['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'AIDS'];
  v_statuses public.project_status[] := array[
    'draft','submitted','under_review','revision_required','approved','published','featured','rejected','published','published',
    'submitted','under_review','published','draft','approved','featured','published','revision_required','archived','published'
  ]::public.project_status[];
  v_titles text[] := array[
    'CampusConnect','MediTrack','AgriSense','EcoBin','StudySync','VoiceAssist for Visually Impaired','SmartParking SVCE',
    'CropDoctor','FinLit','LabBook','GreenGrid','SignBridge','PathFinder Robot','ExamPrep AI','WaterWatch',
    'BusBuddy','CodeMentor','Air Quality Mesh','EventHive','SafeWalk'
  ];
  v_flow public.project_status[];
  v_prev public.project_status;
  s public.project_status;
begin
  for i in 1..20 loop
    v_status := v_statuses[i];
    v_owner := md5('user:' || format('student%s@svce.edu.in', lpad(i::text, 2, '0')))::uuid;
    v_dept := pg_temp.dept(v_codes[1 + (i % 6)]);
    v_project := md5('project:' || i)::uuid;
    v_team := null;

    if i % 2 = 0 then
      v_team := md5('team:' || i)::uuid;
      v_mate := md5('user:' || format('student%s@svce.edu.in', lpad((i + 10)::text, 2, '0')))::uuid;
      insert into public.teams (id, name, slug, department_id, created_by)
      values (v_team, 'Team ' || v_titles[i], 'team-' || lower(regexp_replace(v_titles[i], '[^a-zA-Z0-9]+', '-', 'g')), v_dept, v_owner)
      on conflict do nothing;
      insert into public.team_members (team_id, profile_id, role) values (v_team, v_owner, 'lead'), (v_team, v_mate, 'member')
      on conflict do nothing;
    end if;

    insert into public.projects (
      id, slug, title, tagline, problem, solution, impact, kind, status, owner_id, team_id, department_id,
      repo_url, repo_url_normalized, demo_url, submitted_at, approved_at, published_at, featured_at, created_at
    ) values (
      v_project,
      lower(regexp_replace(v_titles[i], '[^a-zA-Z0-9]+', '-', 'g')),
      v_titles[i],
      'A student-built solution that makes ' || lower(v_titles[i]) || ' effortless for everyone on campus.',
      'Students and staff waste time on a manual, error-prone process.',
      'We built a fast, accessible app with realtime updates and offline support.',
      'Piloted with 200+ users across two departments.',
      case when v_team is null then 'solo'::public.project_kind else 'team'::public.project_kind end,
      v_status, v_owner, v_team, v_dept,
      'https://github.com/buildx-demo/' || lower(regexp_replace(v_titles[i], '[^a-zA-Z0-9]+', '-', 'g')),
      'https://github.com/buildx-demo/' || lower(regexp_replace(v_titles[i], '[^a-zA-Z0-9]+', '-', 'g')),
      case when v_status in ('published', 'featured') then 'https://example.com/demo' else null end,
      case when v_status <> 'draft' then now() - interval '10 days' - (i * interval '1 day') else null end,
      case when v_status in ('approved', 'published', 'featured') then now() - interval '6 days' else null end,
      case when v_status in ('published', 'featured', 'archived') then now() - interval '5 days' + (i * interval '2 hours') else null end,
      case when v_status = 'featured' then now() - interval '2 days' else null end,
      now() - interval '30 days' + (i * interval '1 day')
    ) on conflict do nothing;

    insert into public.project_members (project_id, profile_id, role) values (v_project, v_owner, 'lead') on conflict do nothing;
    if v_team is not null then
      insert into public.project_members (project_id, profile_id, role) values (v_project, v_mate, 'member') on conflict do nothing;
    end if;

    insert into public.project_tech_stacks (project_id, tech_stack_id)
    select v_project, t.id from public.tech_stacks t order by md5(t.slug || i) limit 3 on conflict do nothing;
    insert into public.project_tags (project_id, tag_id)
    select v_project, t.id from public.tags t where t.kind = 'domain' order by md5(t.slug || i) limit 2 on conflict do nothing;

    -- Status history along the happy path up to the current status.
    v_flow := case v_status
      when 'draft' then array['draft']
      when 'submitted' then array['draft','submitted']
      when 'under_review' then array['draft','submitted','under_review']
      when 'revision_required' then array['draft','submitted','under_review','revision_required']
      when 'approved' then array['draft','submitted','under_review','approved']
      when 'published' then array['draft','submitted','under_review','approved','published']
      when 'featured' then array['draft','submitted','under_review','approved','published','featured']
      when 'rejected' then array['draft','submitted','under_review','rejected']
      when 'archived' then array['draft','submitted','under_review','approved','published','archived']
    end::public.project_status[];
    v_prev := null;
    foreach s in array v_flow loop
      insert into public.project_status_history (project_id, from_status, to_status, actor_id, note, created_at)
      values (v_project, v_prev, s,
              case when s in ('under_review','approved','rejected','revision_required','published','featured')
                   then md5('user:reviewer@svce.edu.in')::uuid else v_owner end,
              case s when 'revision_required' then 'Please add a demo video and architecture notes.' else null end,
              now() - interval '20 days' + (array_position(v_flow, s) * interval '2 days'));
      v_prev := s;
    end loop;
  end loop;
end;
$$;

-- A review with rubric scores for every approved/published project.
insert into public.project_reviews (id, project_id, reviewer_id, rubric_id, decision, feedback, total_score)
select md5('review:' || p.id)::uuid, p.id, md5('user:reviewer@svce.edu.in')::uuid, '00000000-0000-4000-8000-0000000000a1',
       'approve', 'Strong execution and clear impact.', 8.2
from public.projects p where p.status in ('approved', 'published', 'featured')
on conflict do nothing;

insert into public.review_scores (review_id, criterion_key, score)
select r.id, c ->> 'key', 7 + (abs(hashtext(r.id::text || (c ->> 'key'))) % 4)
from public.project_reviews r
cross join lateral jsonb_array_elements((select criteria from public.review_rubrics where id = r.rubric_id)) c
on conflict do nothing;

insert into public.project_upvotes (project_id, profile_id)
select p.id, pr.id
from public.projects p
join public.profiles pr on pr.email like 'student%' and abs(hashtext(p.id::text || pr.id::text)) % 3 = 0
where p.status in ('published', 'featured')
on conflict do nothing;

insert into public.collections (slug, title, description) values
  ('hackathon-2026-winners', 'Hackathon 2026 winners', 'Top projects from BuildX Hackathon 2026')
on conflict do nothing;
insert into public.collection_items (collection_id, project_id, position)
select (select id from public.collections where slug = 'hackathon-2026-winners'), p.id, row_number() over ()
from public.projects p where p.status = 'featured'
on conflict do nothing;

-- A pending invite for the e2e "accept invite" flow.
insert into public.team_invites (team_id, project_id, email, invited_by, token)
values (md5('team:2')::uuid, md5('project:2')::uuid, 'student25@svce.edu.in',
        md5('user:student02@svce.edu.in')::uuid, 'seed-invite-token-0000000000000001')
on conflict do nothing;

-- ----------------------------------------------------------------- events --
insert into public.events (id, slug, title, type, summary, starts_at, ends_at, venue, capacity, status, created_by) values
  (md5('event:1')::uuid, 'buildx-hackathon-2026', 'BuildX Hackathon 2026', 'hackathon',
   '36 hours, 60 teams, one campus.', now() - interval '40 days', now() - interval '38 days', 'SVCE Main Auditorium', 300,
   'published', md5('user:gdg.lead@svce.edu.in')::uuid),
  (md5('event:2')::uuid, 'build-with-ai-workshop', 'Build with AI — hands-on workshop', 'workshop',
   'Ship your first AI feature in an afternoon.', now() + interval '10 days', now() + interval '10 days 4 hours', 'CSE Seminar Hall', 120,
   'published', md5('user:gdg.lead@svce.edu.in')::uuid),
  (md5('event:3')::uuid, 'demo-day-winter-2026', 'Demo Day — Winter 2026', 'demo_day',
   'Showcase your project to recruiters and partners.', now() + interval '30 days', now() + interval '30 days 6 hours', 'Convention Centre', 400,
   'published', md5('user:admin@svce.edu.in')::uuid)
on conflict do nothing;

insert into public.event_registrations (event_id, profile_id, status)
select md5('event:1')::uuid, p.id, 'attended'
from public.profiles p where p.email like 'student%' and p.email < 'student21'
on conflict do nothing;
insert into public.event_registrations (event_id, profile_id)
select md5('event:2')::uuid, p.id from public.profiles p where p.email like 'student1%'
on conflict do nothing;

insert into public.announcements (title, body_html, status, publish_at, created_by) values
  ('Submissions for Demo Day are open', '<p>Submit your project before the 20th to be considered for Demo Day.</p>',
   'published', now() - interval '1 day', md5('user:admin@svce.edu.in')::uuid)
on conflict do nothing;

insert into public.faqs (question, answer_html, category, position) values
  ('Who can submit a project?', '<p>Any SVCE student signed in with their college email.</p>', 'general', 1),
  ('Can I submit a team project?', '<p>Yes. Create the project, then invite teammates by their college email.</p>', 'submissions', 2),
  ('How long does review take?', '<p>Most projects are reviewed within 72 hours.</p>', 'submissions', 3)
on conflict do nothing;

insert into public.partners (name, website, tier, position) values
  ('GDG on Campus SVCE', 'https://gdg.community.dev', 'community', 1),
  ('CSM, SVCE', 'https://www.svce.ac.in', 'community', 2)
on conflict do nothing;

insert into public.posts (slug, title, excerpt, body_html, status, published_at, author_id) values
  ('introducing-buildx', 'Introducing BuildX', 'A home for everything SVCE students build.',
   '<p>BuildX showcases products built by SVCE students — powered by GDG on Campus SVCE and backed by CSM.</p>',
   'published', now() - interval '20 days', md5('user:gdg.lead@svce.edu.in')::uuid)
on conflict do nothing;

-- ----------------------------------------------------------- certificates --
insert into public.certificates (code, template_id, recipient_id, recipient_name, title, event_id, hash, issued_by)
select
  'BX-2026-' || upper(substr(md5(p.id::text), 1, 6)),
  '00000000-0000-4000-8000-0000000000c1',
  p.id, p.full_name, 'Participant — BuildX Hackathon 2026', md5('event:1')::uuid,
  encode(extensions.digest('BX-2026-' || upper(substr(md5(p.id::text), 1, 6)) || '|' || p.id, 'sha256'), 'hex'),
  md5('user:gdg.lead@svce.edu.in')::uuid
from public.profiles p where p.email in ('student01@svce.edu.in', 'student02@svce.edu.in', 'student03@svce.edu.in')
on conflict do nothing;

-- -------------------------------------------------------------- email/CRM --
insert into public.inbox_labels (name, color) values ('Sponsorship', 'info'), ('Bug', 'danger'), ('Press', 'warning')
on conflict do nothing;

with t as (
  insert into public.inbox_threads (id, subject, mailbox, participant_emails, last_message_at)
  values (md5('thread:1')::uuid, 'Sponsorship for Demo Day', 'team@buildxsvce.me', '{priya@example.com}', now() - interval '3 hours')
  on conflict do nothing
  returning id
)
insert into public.inbox_messages (thread_id, direction, message_id, from_email, from_name, to_emails, subject, text_body, html_body, received_at)
select id, 'inbound', '<seed-1@example.com>', 'priya@example.com', 'Priya N', '{team@buildxsvce.me}',
       'Sponsorship for Demo Day', 'Hi team, we would love to sponsor Demo Day. Can we talk this week?',
       '<p>Hi team, we would love to sponsor Demo Day. Can we talk this week?</p>', now() - interval '3 hours'
from t
on conflict do nothing;

insert into public.crm_organizations (id, name, kind, website) values
  (md5('org:1')::uuid, 'Acme Cloud', 'company', 'https://example.com')
on conflict do nothing;
insert into public.crm_contacts (organization_id, full_name, email, kind, job_title) values
  (md5('org:1')::uuid, 'Priya N', 'priya@example.com', 'sponsor', 'Developer Relations')
on conflict do nothing;
insert into public.crm_pipelines (id, name, kind) values (md5('pipeline:1')::uuid, 'Sponsorships 2026-27', 'sponsorship')
on conflict do nothing;
insert into public.crm_stages (pipeline_id, name, position, probability) values
  (md5('pipeline:1')::uuid, 'Lead', 1, 10), (md5('pipeline:1')::uuid, 'Contacted', 2, 25),
  (md5('pipeline:1')::uuid, 'Proposal', 3, 50), (md5('pipeline:1')::uuid, 'Negotiation', 4, 75),
  (md5('pipeline:1')::uuid, 'Closed', 5, 100)
on conflict do nothing;

insert into public.support_tickets (subject, requester_id, requester_email, source) values
  ('Cannot upload project cover image', md5('user:student05@svce.edu.in')::uuid, 'student05@svce.edu.in', 'portal');

-- In-app notifications so the bell has data on first run.
insert into public.notifications (user_id, type, title, href, created_at)
select md5('user:student04@svce.edu.in')::uuid, 'project.status_changed', '"StudySync" needs changes', '/projects/' || md5('project:4')::uuid, now() - interval '1 hour';

alter table public.project_status_history enable trigger on_project_status_changed;
alter table public.team_invites enable trigger on_team_invite_created;
select set_config('buildx.status_transition', 'off', false);
