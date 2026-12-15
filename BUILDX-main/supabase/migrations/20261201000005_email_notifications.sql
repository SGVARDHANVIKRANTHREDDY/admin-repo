-- =============================================================================
-- 0005 · Email platform (identities, templates, messages, events, inbox, broadcasts)
--        + notifications, preferences, transactional outbox
-- =============================================================================

-- ------------------------------------------------------------------ email --
create table public.email_identities (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  local_part text not null check (local_part ~ '^[a-z0-9._+-]+$'),
  -- Must be a domain verified in Resend (we send from mail.buildxsvce.me).
  domain text not null,
  reply_to text,
  signature_html text,
  allowed_roles public.app_role[] not null default '{super_admin,admin}',
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (local_part, domain)
);
create unique index email_identities_one_default on public.email_identities (is_default) where is_default;

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  kind text not null default 'editable' check (kind in ('code', 'editable')),
  subject text not null,
  body_html text,
  -- JSON schema-ish map of allowed {{variables}}: { "first_name": { "required": true } }
  variables jsonb not null default '{}'::jsonb,
  current_version int not null default 1,
  is_marketing boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.email_templates (id) on delete cascade,
  version int not null,
  subject text not null,
  body_html text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (template_id, version)
);

create table public.audiences (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- { "departments": [], "years": [], "roles": [], "eventIds": [], "projectStatuses": [], "crmTags": [] }
  filter jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text not null,
  identity_id uuid not null references public.email_identities (id) on delete restrict,
  template_id uuid references public.email_templates (id) on delete set null,
  body_html text,
  audience_id uuid references public.audiences (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sending', 'sent', 'cancelled')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.broadcasts (status, scheduled_at);

create table public.inbox_labels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default 'muted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inbox_threads (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  -- The receiving address, e.g. team@buildxsvce.me / support@buildxsvce.me
  mailbox text not null,
  status public.thread_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  participant_emails text[] not null default '{}',
  label_ids uuid[] not null default '{}',
  profile_id uuid references public.profiles (id) on delete set null,
  contact_id uuid,
  ticket_id uuid,
  is_spam boolean not null default false,
  last_message_at timestamptz not null default now(),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.inbox_threads (mailbox, status, last_message_at desc);
create index on public.inbox_threads (assigned_to);
create index on public.inbox_threads (profile_id);
create index on public.inbox_threads using gin (participant_emails);

create table public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.inbox_threads (id) on delete cascade,
  direction public.email_direction not null,
  -- RFC 5322 Message-ID including angle brackets, used for threading.
  message_id text not null unique,
  in_reply_to text,
  "references" text[] not null default '{}',
  from_email text not null,
  from_name text,
  to_emails text[] not null default '{}',
  cc_emails text[] not null default '{}',
  subject text not null,
  text_body text,
  -- Sanitized with DOMPurify before insert; still rendered in a sandboxed iframe.
  html_body text,
  raw_key text,
  identity_id uuid references public.email_identities (id) on delete set null,
  sent_by uuid references public.profiles (id) on delete set null,
  provider_message_id text,
  is_internal_note boolean not null default false,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.inbox_messages (thread_id, received_at);
create index on public.inbox_messages (in_reply_to);

create table public.inbox_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.inbox_messages (id) on delete cascade,
  filename text not null,
  content_type text not null,
  size int not null,
  storage_key text not null,
  created_at timestamptz not null default now()
);
create index on public.inbox_attachments (message_id);

create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  identity_id uuid references public.email_identities (id) on delete set null,
  to_email text not null,
  to_name text,
  cc text[] not null default '{}',
  subject text not null,
  template_key text,
  status public.email_status not null default 'queued',
  provider text not null default 'resend',
  provider_message_id text unique,
  error text,
  broadcast_id uuid references public.broadcasts (id) on delete set null,
  recipient_profile_id uuid references public.profiles (id) on delete set null,
  contact_id uuid,
  thread_id uuid references public.inbox_threads (id) on delete set null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.email_messages (recipient_profile_id);
create index on public.email_messages (broadcast_id);
create index on public.email_messages (status, created_at desc);
create index on public.email_messages (to_email);

create table public.email_events (
  id uuid primary key default gen_random_uuid(),
  -- Svix message id: guarantees idempotent webhook processing.
  webhook_id text not null unique,
  message_id uuid references public.email_messages (id) on delete cascade,
  provider_message_id text,
  type text not null,
  payload jsonb not null,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.email_events (message_id);
create index on public.email_events (type, occurred_at desc);

create table public.email_suppressions (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  reason text not null check (reason in ('hard_bounce', 'complaint', 'unsubscribe', 'manual')),
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------- notifications --
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  href text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
create index notifications_unread on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null,
  in_app boolean not null default true,
  email boolean not null default true,
  digest boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, event_type)
);

-- Transactional outbox: written in the same transaction as the domain change,
-- drained by services/jobs with retry + exponential backoff.
create table public.outbox (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('email', 'webhook', 'digest')),
  payload jsonb not null,
  idempotency_key text not null unique,
  status public.outbox_status not null default 'pending',
  attempts int not null default 0,
  max_attempts int not null default 8,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  locked_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index outbox_ready on public.outbox (topic, next_attempt_at) where status = 'pending';

-- notify(): one call fans out to in-app + email (+ digest) according to preferences.
create or replace function public.enqueue_notification(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text default null,
  p_href text default null,
  p_data jsonb default '{}'::jsonb,
  p_email_template text default null,
  p_email_props jsonb default '{}'::jsonb,
  p_dedupe_key text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pref public.notification_preferences;
  v_in_app boolean := true;
  v_email boolean := true;
  v_digest boolean := false;
  v_profile public.profiles;
  v_key text := coalesce(p_dedupe_key, gen_random_uuid()::text);
begin
  select * into v_profile from public.profiles where id = p_user_id and deleted_at is null;
  if not found then return; end if;

  select * into v_pref from public.notification_preferences where user_id = p_user_id and event_type = p_type;
  if found then
    v_in_app := v_pref.in_app;
    v_email := v_pref.email;
    v_digest := v_pref.digest;
  end if;

  if v_in_app then
    insert into public.notifications (user_id, type, title, body, href, data)
    values (p_user_id, p_type, p_title, p_body, p_href, p_data);
  end if;

  -- Digest-only users get no per-event email: enqueue_daily_digests() summarises unread notifications.
  if p_email_template is not null and v_email then
    insert into public.outbox (topic, payload, idempotency_key)
    values (
      'email',
      jsonb_build_object(
        'template', p_email_template,
        'to', v_profile.email,
        'toName', v_profile.full_name,
        'recipientProfileId', p_user_id,
        'identity', 'noreply',
        'props', p_email_props || jsonb_build_object('firstName', split_part(coalesce(v_profile.full_name, ''), ' ', 1)),
        'eventType', p_type,
        'title', p_title,
        'href', p_href
      ),
      p_type || ':' || p_user_id || ':' || v_key
    )
    on conflict (idempotency_key) do nothing;
  end if;
end;
$$;
revoke execute on function public.enqueue_notification(uuid, text, text, text, text, jsonb, text, jsonb, text) from anon, authenticated, public;
grant execute on function public.enqueue_notification(uuid, text, text, text, text, jsonb, text, jsonb, text) to service_role;

-- Notify every project member (and reviewers on submission) whenever status changes.
create or replace function public.on_project_status_changed()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project public.projects;
  v_member record;
  v_staff record;
  v_template text;
  v_title text;
begin
  select * into v_project from public.projects where id = new.project_id;

  v_template := case new.to_status
    when 'submitted' then 'project-submitted'
    when 'under_review' then 'project-under-review'
    when 'revision_required' then 'revision-requested'
    when 'approved' then 'project-approved'
    when 'published' then 'project-published'
    when 'featured' then 'project-published'
    when 'rejected' then 'project-rejected'
    else null
  end;
  v_title := format('"%s" is now %s', v_project.title, replace(new.to_status::text, '_', ' '));

  for v_member in select pm.profile_id from public.project_members pm where pm.project_id = new.project_id loop
    perform public.enqueue_notification(
      v_member.profile_id,
      'project.status_changed',
      v_title,
      new.note,
      '/projects/' || v_project.id,
      jsonb_build_object('projectId', v_project.id, 'from', new.from_status, 'to', new.to_status),
      v_template,
      jsonb_build_object('projectTitle', v_project.title, 'projectSlug', v_project.slug, 'projectId', v_project.id, 'note', new.note),
      new.id::text
    );
  end loop;

  if new.to_status = 'submitted' then
    for v_staff in
      select distinct ur.user_id
      from public.user_roles ur
      where ur.role in ('super_admin', 'admin')
         or (ur.role in ('hod', 'reviewer') and (ur.department_id is null or ur.department_id = v_project.department_id))
    loop
      perform public.enqueue_notification(
        v_staff.user_id,
        'admin.new_submission',
        format('New submission: %s', v_project.title),
        v_project.tagline,
        '/approvals/' || v_project.id,
        jsonb_build_object('projectId', v_project.id),
        'admin-new-submission',
        jsonb_build_object('projectTitle', v_project.title, 'projectId', v_project.id),
        new.id::text
      );
    end loop;
  end if;
  return new;
end;
$$;

create trigger on_project_status_changed
  after insert on public.project_status_history
  for each row execute function public.on_project_status_changed();

-- Team invite → email the invitee (they may not have an account yet) + in-app if they do.
create or replace function public.on_team_invite_created()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_inviter public.profiles;
  v_invitee uuid;
  v_project_title text;
begin
  select * into v_team from public.teams where id = new.team_id;
  select * into v_inviter from public.profiles where id = new.invited_by;
  select title into v_project_title from public.projects where id = new.project_id;
  select id into v_invitee from public.profiles where email = new.email;

  if v_invitee is not null then
    insert into public.notifications (user_id, type, title, body, href, data)
    values (
      v_invitee, 'team.invite_sent',
      format('%s invited you to join %s', coalesce(v_inviter.full_name, 'A teammate'), v_team.name),
      v_project_title, '/invites/' || new.token, jsonb_build_object('teamId', new.team_id)
    );
  end if;

  insert into public.outbox (topic, payload, idempotency_key)
  values (
    'email',
    jsonb_build_object(
      'template', 'team-invite',
      'to', new.email,
      'identity', 'team',
      'recipientProfileId', v_invitee,
      'props', jsonb_build_object(
        'inviterName', coalesce(v_inviter.full_name, 'A teammate'),
        'teamName', v_team.name,
        'projectTitle', v_project_title,
        'token', new.token
      )
    ),
    'team.invite_sent:' || new.id
  );
  return new;
end;
$$;

create trigger on_team_invite_created
  after insert on public.team_invites
  for each row execute function public.on_team_invite_created();

-- Hard bounces and complaints suppress the address automatically.
create or replace function public.on_email_event()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if new.message_id is not null then
    update public.email_messages
       set status = case new.type
         when 'email.sent' then 'sent'
         when 'email.delivered' then 'delivered'
         when 'email.opened' then 'opened'
         when 'email.clicked' then 'clicked'
         when 'email.bounced' then 'bounced'
         when 'email.complained' then 'complained'
         when 'email.failed' then 'failed'
         else status::text
       end::public.email_status
     where id = new.message_id;
  end if;

  if new.type in ('email.bounced', 'email.complained') then
    select lower(to_email) into v_email from public.email_messages where id = new.message_id;
    if v_email is not null and (new.type = 'email.complained' or coalesce(new.payload #>> '{data,bounce,type}', 'Permanent') = 'Permanent') then
      insert into public.email_suppressions (email, reason, source)
      values (v_email, case when new.type = 'email.complained' then 'complaint' else 'hard_bounce' end, 'resend-webhook')
      on conflict (email) do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger on_email_event after insert on public.email_events
  for each row execute function public.on_email_event();

-- Worker helpers (service_role only) -------------------------------------------
create or replace function public.claim_outbox(p_topic text, p_limit int default 25)
returns setof public.outbox
language sql security definer
set search_path = ''
as $$
  update public.outbox o
     set status = 'processing', attempts = o.attempts + 1, locked_at = now()
   where o.id in (
     select id from public.outbox
      where topic = p_topic and status = 'pending' and next_attempt_at <= now()
      order by next_attempt_at
      limit p_limit
      for update skip locked
   )
  returning o.*;
$$;

create or replace function public.complete_outbox(p_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_ok then
    update public.outbox set status = 'sent', processed_at = now(), last_error = null, locked_at = null where id = p_id;
  else
    update public.outbox
       set status = case when attempts >= max_attempts then 'dead'::public.outbox_status else 'pending'::public.outbox_status end,
           -- exponential backoff: 30s, 1m, 2m, 4m … capped at 6h
           next_attempt_at = now() + least(interval '6 hours', interval '30 seconds' * power(2, greatest(attempts - 1, 0))),
           last_error = left(p_error, 2000),
           locked_at = null
     where id = p_id;
  end if;
end;
$$;

-- Return jobs stuck in "processing" (crashed worker) to the queue.
create or replace function public.reclaim_outbox()
returns int
language sql security definer
set search_path = ''
as $$
  with r as (
    update public.outbox set status = 'pending', locked_at = null
     where status = 'processing' and locked_at < now() - interval '10 minutes'
    returning 1
  )
  select count(*)::int from r;
$$;

revoke execute on function public.claim_outbox(text, int) from anon, authenticated, public;
revoke execute on function public.complete_outbox(uuid, boolean, text) from anon, authenticated, public;
revoke execute on function public.reclaim_outbox() from anon, authenticated, public;
grant execute on function public.claim_outbox(text, int), public.complete_outbox(uuid, boolean, text), public.reclaim_outbox() to service_role;

select public.attach_updated_at_triggers();
