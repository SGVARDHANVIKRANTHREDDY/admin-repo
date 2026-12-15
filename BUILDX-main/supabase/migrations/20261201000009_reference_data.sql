-- =============================================================================
-- 0009 · Reference data required in EVERY environment (prod included):
--        roles, permission catalogue, default role matrix, SVCE + allowed domain,
--        default rubric, sender identities, code-template registry, settings.
-- Demo/sample data lives in supabase/seed.sql (local + staging only).
-- Keep in sync with packages/validators/src/{enums,permissions}.ts.
-- =============================================================================

insert into public.roles (key, name, description) values
  ('super_admin', 'Super admin', 'Full access including roles, API keys and impersonation'),
  ('admin', 'Admin', 'Runs the platform day to day'),
  ('principal', 'Principal', 'Institution-wide oversight and approvals'),
  ('hod', 'Head of Department', 'Reviews and approves projects in their department'),
  ('faculty_mentor', 'Faculty mentor', 'Mentors teams and reviews projects in their department'),
  ('reviewer', 'Reviewer', 'Scores projects against the rubric'),
  ('club_lead', 'Club lead (GDG/CSM)', 'Events, content, certificates and communications'),
  ('student', 'Student', 'Builds and submits projects'),
  ('partner', 'Partner', 'External partner with read-limited access')
on conflict (key) do nothing;

insert into public.permissions (key) values
  ('dashboard:read'), ('students:read'), ('students:write'), ('students:impersonate'),
  ('departments:read'), ('departments:write'), ('institutions:write'), ('mentors:write'),
  ('teams:read'), ('teams:write'), ('projects:read'), ('projects:review'), ('projects:approve'),
  ('projects:publish'), ('showcase:write'), ('taxonomy:write'), ('events:read'), ('events:write'),
  ('content:write'), ('certificates:read'), ('certificates:issue'), ('certificates:revoke'),
  ('badges:write'), ('email:read'), ('email:send'), ('email:broadcast'), ('email:templates'),
  ('email:settings'), ('crm:read'), ('crm:write'), ('tickets:read'), ('tickets:write'),
  ('media:write'), ('reports:read'), ('roles:write'), ('audit:read'), ('integrations:write'),
  ('api_keys:write'), ('feature_flags:write'), ('settings:write'), ('system:read')
on conflict (key) do nothing;

-- super_admin: everything
insert into public.role_permissions (role, permission)
select 'super_admin', key from public.permissions on conflict do nothing;

-- admin: everything except the most sensitive
insert into public.role_permissions (role, permission)
select 'admin', key from public.permissions
where key not in ('students:impersonate', 'roles:write', 'api_keys:write')
on conflict do nothing;

insert into public.role_permissions (role, permission)
select r.role::public.app_role, p.permission
from (values
  ('principal', array['dashboard:read','students:read','departments:read','teams:read','projects:read','events:read','certificates:read','reports:read','projects:approve','audit:read']),
  ('hod', array['dashboard:read','students:read','departments:read','teams:read','projects:read','events:read','certificates:read','reports:read','projects:review','projects:approve','mentors:write']),
  ('faculty_mentor', array['dashboard:read','students:read','teams:read','projects:read','projects:review']),
  ('reviewer', array['dashboard:read','projects:read','projects:review']),
  ('club_lead', array['dashboard:read','students:read','departments:read','teams:read','projects:read','events:read','certificates:read','reports:read','events:write','content:write','certificates:issue','email:read','email:send','crm:read','crm:write','tickets:read','tickets:write']),
  ('partner', array['events:read'])
) as r(role, perms)
cross join lateral unnest(r.perms) as p(permission)
on conflict do nothing;

-- SVCE + allowed sign-up domain
insert into public.institutions (id, name, short_name, city, website)
values ('00000000-0000-4000-8000-000000000001', 'Sri Venkateswara College of Engineering', 'SVCE', 'Sriperumbudur', 'https://www.svce.ac.in')
on conflict (short_name) do nothing;

insert into public.allowed_email_domains (domain, institution_id)
values ('svce.ac.in', '00000000-0000-4000-8000-000000000001')
on conflict (domain) do nothing;

insert into public.review_rubrics (id, name, criteria) values (
  '00000000-0000-4000-8000-0000000000a1',
  'Standard project rubric v1',
  '[
    {"key": "innovation", "label": "Innovation & originality", "weight": 0.25, "max": 10},
    {"key": "technical", "label": "Technical depth", "weight": 0.25, "max": 10},
    {"key": "impact", "label": "Impact & usefulness", "weight": 0.2, "max": 10},
    {"key": "completeness", "label": "Completeness & polish", "weight": 0.15, "max": 10},
    {"key": "presentation", "label": "Documentation & presentation", "weight": 0.15, "max": 10}
  ]'::jsonb
) on conflict (id) do nothing;

-- Sender identities: we SEND from the verified subdomain mail.buildxsvce.me and set
-- Reply-To to the root-domain mailbox, which Cloudflare Email Routing delivers to the inbox worker.
insert into public.email_identities (display_name, local_part, domain, reply_to, allowed_roles, is_default) values
  ('BuildX Team', 'team', 'mail.buildxsvce.me', 'team@buildxsvce.me', '{super_admin,admin,club_lead}', true),
  ('BuildX Support', 'support', 'mail.buildxsvce.me', 'support@buildxsvce.me', '{super_admin,admin,club_lead}', false),
  ('BuildX Certificates', 'certificates', 'mail.buildxsvce.me', 'team@buildxsvce.me', '{super_admin,admin,club_lead}', false),
  ('GDG on Campus SVCE', 'gdg', 'mail.buildxsvce.me', 'gdg@buildxsvce.me', '{super_admin,admin,club_lead}', false),
  ('BuildX', 'noreply', 'mail.buildxsvce.me', null, '{super_admin,admin}', false)
on conflict (local_part, domain) do nothing;

-- Registry of code (React Email) templates so the admin can list + test-send them.
insert into public.email_templates (key, name, kind, subject) values
  ('welcome', 'Welcome', 'code', 'Welcome to BuildX'),
  ('verify-email', 'Verify email / OTP', 'code', 'Your BuildX sign-in code'),
  ('team-invite', 'Team invite', 'code', 'You''ve been invited to a BuildX team'),
  ('project-submitted', 'Project submitted', 'code', 'Your project was submitted'),
  ('project-under-review', 'Project under review', 'code', 'Your project is under review'),
  ('revision-requested', 'Revision requested', 'code', 'Changes requested on your project'),
  ('project-approved', 'Project approved', 'code', 'Your project was approved'),
  ('project-published', 'Project published', 'code', 'Your project is live on BuildX'),
  ('project-rejected', 'Project rejected', 'code', 'An update on your project'),
  ('event-registration', 'Event registration', 'code', 'You''re registered'),
  ('event-reminder', 'Event reminder', 'code', 'Starting soon'),
  ('certificate-issued', 'Certificate issued', 'code', 'Your certificate is ready'),
  ('weekly-digest', 'Digest', 'code', 'Your BuildX digest'),
  ('admin-new-submission', 'Admin: new submission', 'code', 'New project submission'),
  ('support-ticket-reply', 'Support ticket reply', 'code', 'Re: your support request')
on conflict (key) do nothing;

insert into public.certificate_templates (id, name, fields) values (
  '00000000-0000-4000-8000-0000000000c1',
  'BuildX default (A4 landscape)',
  '[
    {"key": "recipient_name", "x": 421, "y": 250, "fontSize": 34, "align": "center"},
    {"key": "title", "x": 421, "y": 310, "fontSize": 16, "align": "center"},
    {"key": "issued_on", "x": 120, "y": 500, "fontSize": 11, "align": "left"},
    {"key": "code", "x": 120, "y": 518, "fontSize": 9, "align": "left"}
  ]'::jsonb
) on conflict (id) do nothing;

insert into public.platform_settings (key, value, is_public) values
  ('branding', '{"name": "BuildX", "primaryColor": "#1b2a4e", "poweredBy": "Powered by GDG on Campus SVCE · Backed by CSM, SVCE"}', true),
  ('submissions', '{"open": true, "windowStart": null, "windowEnd": null, "maxTeamSize": 6}', true),
  ('review', '{"slaHours": 72, "reviewersPerProject": 1, "autoAssign": "round_robin_department"}', false),
  ('maintenance', '{"enabled": false, "message": null}', true)
on conflict (key) do nothing;

insert into public.feature_flags (key, description, enabled) values
  ('networking', 'Student directory, follow/connect and teammate board', false),
  ('crm', 'CRM module in the admin console', true),
  ('broadcasts', 'Bulk email broadcasts', false),
  ('impersonation', 'Super-admin view-as (audited)', false)
on conflict (key) do nothing;
