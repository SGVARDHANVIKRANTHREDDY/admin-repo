-- =============================================================================
-- 0001 · Extensions, schemas, enums, shared helpers
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgmq;
create extension if not exists pg_cron;

-- Authorization helpers live in their own schema so they never collide with app objects.
create schema if not exists authz;
grant usage on schema authz to anon, authenticated, service_role, supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- Enums (mirrored in packages/validators/src/enums.ts)
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'super_admin', 'admin', 'principal', 'hod', 'faculty_mentor', 'reviewer', 'club_lead', 'student', 'partner'
);

create type public.project_status as enum (
  'draft', 'submitted', 'under_review', 'revision_required', 'approved', 'published', 'featured', 'rejected', 'archived'
);
create type public.project_kind as enum ('solo', 'team');
create type public.member_role as enum ('lead', 'member');
create type public.invite_status as enum ('pending', 'accepted', 'declined', 'expired', 'revoked');

create type public.event_type as enum ('hackathon', 'workshop', 'talk', 'demo_day', 'meetup', 'competition', 'other');
create type public.registration_status as enum ('registered', 'waitlisted', 'cancelled', 'attended');
create type public.content_status as enum ('draft', 'in_review', 'scheduled', 'published', 'archived');

create type public.ticket_status as enum ('open', 'pending', 'resolved', 'closed');
create type public.ticket_priority as enum ('low', 'normal', 'high', 'urgent');

create type public.email_status as enum (
  'queued', 'sending', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'failed', 'suppressed'
);
create type public.email_direction as enum ('inbound', 'outbound');
create type public.thread_status as enum ('open', 'pending', 'closed');

create type public.outbox_status as enum ('pending', 'processing', 'sent', 'failed', 'dead');
create type public.certificate_status as enum ('valid', 'revoked');
create type public.profile_visibility as enum ('public', 'campus', 'private');
create type public.account_status as enum ('pending', 'active', 'suspended');
create type public.deal_status as enum ('open', 'won', 'lost');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Attach the updated_at trigger to every public table that has the column.
-- Called at the end of each migration that creates tables.
create or replace function public.attach_updated_at_triggers()
returns void
language plpgsql
set search_path = ''
as $$
declare
  t record;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t.table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t.table_name
    );
  end loop;
end;
$$;
