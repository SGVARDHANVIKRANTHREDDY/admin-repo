-- =============================================================================
-- 0007 · Row Level Security. Default deny on EVERY table; explicit policies below.
-- Tested in supabase/tests/*.test.sql (pgTAP) — run `pnpm db:test`.
-- =============================================================================

-- Enable RLS on every table in public (new tables must be added in their own migration).
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

-- ------------------------------------------------------- auth hook access --
create policy "auth admin reads allowed domains" on public.allowed_email_domains
  for select to supabase_auth_admin using (true);
create policy "auth admin reads external invites" on public.external_invites
  for select to supabase_auth_admin using (true);
create policy "auth admin reads user roles" on public.user_roles
  for select to supabase_auth_admin using (true);

-- ------------------------------------------------------- public reference --
-- Readable by everyone (anon included); writable by permission holders.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('institutions', 'institutions:write'),
      ('departments', 'departments:write'),
      ('academic_years', 'settings:write'),
      ('skills', 'taxonomy:write'),
      ('tags', 'taxonomy:write'),
      ('tech_stacks', 'taxonomy:write'),
      ('badges', 'badges:write'),
      ('roles', 'roles:write'),
      ('permissions', 'roles:write'),
      ('role_permissions', 'roles:write')
    ) as v(tbl, perm)
  loop
    execute format('create policy "read %1$s" on public.%1$I for select to anon, authenticated using (true)', r.tbl);
    execute format(
      'create policy "manage %1$s" on public.%1$I for all to authenticated using (authz.has_permission(%2$L)) with check (authz.has_permission(%2$L))',
      r.tbl, r.perm
    );
  end loop;
end;
$$;

-- --------------------------------------------------- staff-only tables --
-- No student/anon access at all. Permission-gated for staff.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('allowed_email_domains', 'settings:write', 'settings:write'),
      ('external_invites', 'students:write', 'students:write'),
      ('sessions_audit', 'audit:read', 'audit:read'),
      ('review_rubrics', 'projects:review', 'settings:write'),
      ('certificate_templates', 'certificates:read', 'certificates:issue'),
      ('certificate_verifications', 'certificates:read', 'certificates:revoke'),
      ('email_identities', 'email:read', 'email:settings'),
      ('email_templates', 'email:read', 'email:templates'),
      ('email_template_versions', 'email:read', 'email:templates'),
      ('email_messages', 'email:read', 'email:send'),
      ('email_events', 'email:read', 'email:settings'),
      ('email_suppressions', 'email:read', 'email:settings'),
      ('inbox_threads', 'email:read', 'email:send'),
      ('inbox_messages', 'email:read', 'email:send'),
      ('inbox_attachments', 'email:read', 'email:send'),
      ('inbox_labels', 'email:read', 'email:settings'),
      ('broadcasts', 'email:read', 'email:broadcast'),
      ('audiences', 'email:read', 'email:broadcast'),
      ('crm_organizations', 'crm:read', 'crm:write'),
      ('crm_contacts', 'crm:read', 'crm:write'),
      ('crm_pipelines', 'crm:read', 'crm:write'),
      ('crm_stages', 'crm:read', 'crm:write'),
      ('crm_deals', 'crm:read', 'crm:write'),
      ('crm_activities', 'crm:read', 'crm:write'),
      ('crm_tasks', 'crm:read', 'crm:write'),
      ('crm_notes', 'crm:read', 'crm:write'),
      ('media_assets', 'media:write', 'media:write'),
      ('feature_flags', 'system:read', 'feature_flags:write'),
      ('api_keys', 'api_keys:write', 'api_keys:write'),
      ('webhook_endpoints', 'integrations:write', 'integrations:write'),
      ('job_runs', 'system:read', 'system:read')
    ) as v(tbl, read_perm, write_perm)
  loop
    execute format('create policy "staff read %1$s" on public.%1$I for select to authenticated using (authz.has_permission(%2$L))', r.tbl, r.read_perm);
    execute format('create policy "staff insert %1$s" on public.%1$I for insert to authenticated with check (authz.has_permission(%2$L))', r.tbl, r.write_perm);
    execute format('create policy "staff update %1$s" on public.%1$I for update to authenticated using (authz.has_permission(%2$L)) with check (authz.has_permission(%2$L))', r.tbl, r.write_perm);
    execute format('create policy "staff delete %1$s" on public.%1$I for delete to authenticated using (authz.has_permission(%2$L))', r.tbl, r.write_perm);
  end loop;
end;
$$;

-- outbox: service_role only (no policies = deny for anon/authenticated).

-- audit_logs: read with permission; inserts happen through service role in server actions.
create policy "read audit logs" on public.audit_logs for select to authenticated using (authz.has_permission('audit:read'));

-- platform_settings: public keys are readable by everyone.
create policy "read public settings" on public.platform_settings for select to anon, authenticated
  using (is_public or authz.has_permission('settings:write'));
create policy "manage settings" on public.platform_settings for all to authenticated
  using (authz.has_permission('settings:write')) with check (authz.has_permission('settings:write'));

-- --------------------------------------------------------------- profiles --
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "staff read profiles" on public.profiles for select to authenticated
  using (authz.has_permission('students:read', department_id));
create policy "campus reads visible profiles" on public.profiles for select to authenticated
  using (visibility in ('public', 'campus') and deleted_at is null and status = 'active');
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "staff update profiles" on public.profiles for update to authenticated
  using (authz.has_permission('students:write', department_id)) with check (authz.has_permission('students:write', department_id));

-- Anonymous visitors only ever see the safe projection below (no email, no roll number).
create view public.public_profiles
with (security_invoker = false) as
  select id, handle, full_name, avatar_url, bio, department_id, graduation_year, github_url, linkedin_url, open_to_collab
  from public.profiles
  where visibility = 'public' and deleted_at is null and status = 'active' and handle is not null;
grant select on public.public_profiles to anon, authenticated;

create policy "read own skills" on public.profile_skills for select to anon, authenticated using (true);
create policy "manage own skills" on public.profile_skills for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or authz.has_permission('roles:write') or authz.has_permission('students:read'));
create policy "manage roles" on public.user_roles for all to authenticated
  using (authz.has_permission('roles:write')) with check (authz.has_permission('roles:write'));

-- ------------------------------------------------------------ teams --
create policy "read teams" on public.teams for select to authenticated
  using (authz.is_team_member(id) or created_by = auth.uid() or authz.has_permission('teams:read', department_id));
create policy "anon reads teams with published projects" on public.teams for select to anon
  using (exists (select 1 from public.projects p where p.team_id = teams.id and p.status in ('published', 'featured')));
create policy "create team" on public.teams for insert to authenticated with check (created_by = auth.uid());
create policy "lead updates team" on public.teams for update to authenticated
  using (exists (select 1 from public.team_members tm where tm.team_id = teams.id and tm.profile_id = auth.uid() and tm.role = 'lead')
         or authz.has_permission('teams:write', department_id));

create policy "read team members" on public.team_members for select to authenticated
  using (authz.is_team_member(team_id) or authz.has_permission('teams:read'));
create policy "creator adds self as lead" on public.team_members for insert to authenticated
  with check (profile_id = auth.uid() and exists (select 1 from public.teams t where t.id = team_id and t.created_by = auth.uid()));
create policy "member leaves team" on public.team_members for delete to authenticated
  using (profile_id = auth.uid() or authz.has_permission('teams:write'));

create policy "read invites" on public.team_invites for select to authenticated
  using (email = authz.my_email() or invited_by = auth.uid() or authz.is_team_member(team_id) or authz.has_permission('teams:read'));
create policy "members invite" on public.team_invites for insert to authenticated
  with check (invited_by = auth.uid() and authz.is_team_member(team_id));
create policy "inviter revokes" on public.team_invites for update to authenticated
  using (invited_by = auth.uid()) with check (invited_by = auth.uid());

-- ------------------------------------------------------------ projects --
create policy "anyone reads published projects" on public.projects for select to anon, authenticated
  using (status in ('published', 'featured') and deleted_at is null);
create policy "members read own projects" on public.projects for select to authenticated
  using (owner_id = auth.uid() or authz.is_project_member(id));
create policy "staff read projects in scope" on public.projects for select to authenticated
  using (authz.has_permission('projects:read', department_id));
create policy "students create projects" on public.projects for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft');
create policy "members edit drafts" on public.projects for update to authenticated
  using (authz.is_project_member(id) and status in ('draft', 'revision_required'))
  with check (authz.is_project_member(id));
create policy "staff edit projects in scope" on public.projects for update to authenticated
  using (authz.has_permission('projects:review', department_id) or authz.has_permission('showcase:write'))
  with check (authz.has_permission('projects:review', department_id) or authz.has_permission('showcase:write'));

-- Child tables follow project visibility.
do $$
declare
  t text;
begin
  foreach t in array array['project_members', 'project_media', 'project_links', 'project_tags', 'project_tech_stacks', 'project_upvotes', 'collection_items']
  loop
    execute format('create policy "read %1$s via project" on public.%1$I for select to anon, authenticated using (authz.can_view_project(project_id))', t);
  end loop;
  foreach t in array array['project_media', 'project_links', 'project_tags', 'project_tech_stacks']
  loop
    execute format(
      'create policy "members manage %1$s" on public.%1$I for all to authenticated using (authz.is_project_member(project_id) or authz.has_permission(''showcase:write'')) with check (authz.is_project_member(project_id) or authz.has_permission(''showcase:write''))',
      t
    );
  end loop;
end;
$$;

create policy "owner adds members" on public.project_members for insert to authenticated
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));
create policy "owner removes members" on public.project_members for delete to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()) or profile_id = auth.uid());

create policy "upvote as self" on public.project_upvotes for insert to authenticated with check (profile_id = auth.uid());
create policy "remove own upvote" on public.project_upvotes for delete to authenticated using (profile_id = auth.uid());

create policy "read history" on public.project_status_history for select to authenticated
  using (authz.is_project_member(project_id) or exists (
    select 1 from public.projects p where p.id = project_id and authz.has_permission('projects:read', p.department_id)));

create policy "read reviews" on public.project_reviews for select to authenticated
  using (authz.is_project_member(project_id) or exists (
    select 1 from public.projects p where p.id = project_id and authz.has_permission('projects:review', p.department_id)));
create policy "reviewers write reviews" on public.project_reviews for insert to authenticated
  with check (reviewer_id = auth.uid() and exists (
    select 1 from public.projects p where p.id = project_id and authz.has_permission('projects:review', p.department_id)));

create policy "read scores" on public.review_scores for select to authenticated
  using (exists (select 1 from public.project_reviews r where r.id = review_id
                 and (authz.is_project_member(r.project_id) or authz.has_permission('projects:review'))));
create policy "reviewers write scores" on public.review_scores for insert to authenticated
  with check (exists (select 1 from public.project_reviews r where r.id = review_id and r.reviewer_id = auth.uid()));

create policy "read comments" on public.project_comments for select to authenticated
  using ((not is_internal and authz.is_project_member(project_id)) or authz.has_permission('projects:review'));
create policy "write comments" on public.project_comments for insert to authenticated
  with check (author_id = auth.uid() and (authz.is_project_member(project_id) or authz.has_permission('projects:review')));

create policy "read public collections" on public.collections for select to anon, authenticated
  using (is_public or authz.has_permission('showcase:write'));
create policy "manage collections" on public.collections for all to authenticated
  using (authz.has_permission('showcase:write')) with check (authz.has_permission('showcase:write'));
create policy "manage collection items" on public.collection_items for all to authenticated
  using (authz.has_permission('showcase:write')) with check (authz.has_permission('showcase:write'));

-- ------------------------------------------------------------ networking --
create policy "campus reads connections" on public.connections for select to authenticated using (true);
create policy "manage own connections" on public.connections for all to authenticated
  using (follower_id = auth.uid() or following_id = auth.uid()) with check (follower_id = auth.uid());
create policy "read endorsements" on public.endorsements for select to anon, authenticated using (true);
create policy "endorse as self" on public.endorsements for insert to authenticated with check (endorser_id = auth.uid());
create policy "remove own endorsement" on public.endorsements for delete to authenticated using (endorser_id = auth.uid());
create policy "campus reads collab posts" on public.collab_posts for select to authenticated using (deleted_at is null);
create policy "manage own collab posts" on public.collab_posts for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

-- ---------------------------------------------------------- events/content --
create policy "read published events" on public.events for select to anon, authenticated
  using ((status = 'published' and deleted_at is null) or authz.has_permission('events:write'));
create policy "manage events" on public.events for all to authenticated
  using (authz.has_permission('events:write')) with check (authz.has_permission('events:write'));

create policy "read own registrations" on public.event_registrations for select to authenticated
  using (profile_id = auth.uid() or authz.has_permission('events:read'));
create policy "register self" on public.event_registrations for insert to authenticated
  with check (profile_id = auth.uid());
create policy "cancel own registration" on public.event_registrations for update to authenticated
  using (profile_id = auth.uid() or authz.has_permission('events:write'));

create policy "read checkins" on public.event_checkins for select to authenticated
  using (authz.has_permission('events:read') or exists (
    select 1 from public.event_registrations r where r.id = registration_id and r.profile_id = auth.uid()));
create policy "staff check in" on public.event_checkins for insert to authenticated with check (authz.has_permission('events:write'));

create policy "read published announcements" on public.announcements for select to authenticated
  using ((status = 'published' and coalesce(publish_at, now()) <= now()) or authz.has_permission('content:write'));
create policy "manage announcements" on public.announcements for all to authenticated
  using (authz.has_permission('content:write')) with check (authz.has_permission('content:write'));

do $$
declare
  t text;
begin
  foreach t in array array['content_pages', 'posts']
  loop
    execute format(
      'create policy "read published %1$s" on public.%1$I for select to anon, authenticated using (status = ''published'' or authz.has_permission(''content:write''))', t);
    execute format(
      'create policy "manage %1$s" on public.%1$I for all to authenticated using (authz.has_permission(''content:write'')) with check (authz.has_permission(''content:write''))', t);
  end loop;
end;
$$;
create policy "read faqs" on public.faqs for select to anon, authenticated using (is_published or authz.has_permission('content:write'));
create policy "manage faqs" on public.faqs for all to authenticated
  using (authz.has_permission('content:write')) with check (authz.has_permission('content:write'));
create policy "read partners" on public.partners for select to anon, authenticated using (is_active or authz.has_permission('content:write'));
create policy "manage partners" on public.partners for all to authenticated
  using (authz.has_permission('content:write')) with check (authz.has_permission('content:write'));

-- ----------------------------------------------------------- certificates --
-- Public verification goes through public.verify_certificate() only.
create policy "read own certificates" on public.certificates for select to authenticated
  using (recipient_id = auth.uid() or authz.has_permission('certificates:read'));
create policy "issue certificates" on public.certificates for insert to authenticated
  with check (authz.has_permission('certificates:issue'));
create policy "revoke certificates" on public.certificates for update to authenticated
  using (authz.has_permission('certificates:revoke')) with check (authz.has_permission('certificates:revoke'));

create policy "read badges awarded" on public.user_badges for select to anon, authenticated using (true);
create policy "award badges" on public.user_badges for all to authenticated
  using (authz.has_permission('badges:write')) with check (authz.has_permission('badges:write'));

-- ---------------------------------------------------------- notifications --
create policy "read own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "mark own notifications" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "manage own preferences" on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ------------------------------------------------------------- tickets --
create policy "read own tickets" on public.support_tickets for select to authenticated
  using (requester_id = auth.uid() or authz.has_permission('tickets:read'));
create policy "open ticket" on public.support_tickets for insert to authenticated
  with check (requester_id = auth.uid() or authz.has_permission('tickets:write'));
create policy "staff update tickets" on public.support_tickets for update to authenticated
  using (authz.has_permission('tickets:write')) with check (authz.has_permission('tickets:write'));

create policy "read ticket messages" on public.ticket_messages for select to authenticated
  using (authz.has_permission('tickets:read') or (not is_internal and exists (
    select 1 from public.support_tickets t where t.id = ticket_id and t.requester_id = auth.uid())));
create policy "write ticket messages" on public.ticket_messages for insert to authenticated
  with check (author_id = auth.uid() and (authz.has_permission('tickets:write') or (not is_internal and exists (
    select 1 from public.support_tickets t where t.id = ticket_id and t.requester_id = auth.uid()))));

-- ------------------------------------------------------------- realtime --
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.inbox_threads;
alter publication supabase_realtime add table public.project_reviews;
