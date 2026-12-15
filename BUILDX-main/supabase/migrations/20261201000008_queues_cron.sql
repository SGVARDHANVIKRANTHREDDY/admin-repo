-- =============================================================================
-- 0008 · Supabase Queues (pgmq) for bulk jobs + pg_cron schedules
-- =============================================================================

select pgmq.create('certificates');
select pgmq.create('broadcasts');

-- Thin wrappers so supabase-js (service role) can use pgmq via RPC.
create or replace function public.queue_send(p_queue text, p_message jsonb, p_delay int default 0)
returns bigint
language sql security definer
set search_path = ''
as $$
  select pgmq.send(p_queue, p_message, p_delay);
$$;

create or replace function public.queue_send_batch(p_queue text, p_messages jsonb[])
returns setof bigint
language sql security definer
set search_path = ''
as $$
  select pgmq.send_batch(p_queue, p_messages);
$$;

create or replace function public.queue_read(p_queue text, p_vt int default 60, p_qty int default 10)
returns table (msg_id bigint, read_ct int, enqueued_at timestamptz, message jsonb)
language sql security definer
set search_path = ''
as $$
  select m.msg_id, m.read_ct, m.enqueued_at, m.message from pgmq.read(p_queue, p_vt, p_qty) m;
$$;

create or replace function public.queue_archive(p_queue text, p_msg_id bigint)
returns boolean
language sql security definer
set search_path = ''
as $$
  select pgmq.archive(p_queue, p_msg_id);
$$;

create or replace function public.queue_metrics()
returns table (queue_name text, queue_length bigint, oldest_msg_age_sec int)
language sql security definer
set search_path = ''
as $$
  select m.queue_name, m.queue_length, m.oldest_msg_age_sec from pgmq.metrics_all() m;
$$;

revoke execute on function public.queue_send(text, jsonb, int) from anon, authenticated, public;
revoke execute on function public.queue_send_batch(text, jsonb[]) from anon, authenticated, public;
revoke execute on function public.queue_read(text, int, int) from anon, authenticated, public;
revoke execute on function public.queue_archive(text, bigint) from anon, authenticated, public;
revoke execute on function public.queue_metrics() from anon, authenticated, public;
grant execute on function
  public.queue_send(text, jsonb, int),
  public.queue_send_batch(text, jsonb[]),
  public.queue_read(text, int, int),
  public.queue_archive(text, bigint),
  public.queue_metrics()
to service_role;

-- SLA breach alerts: submissions waiting more than 72h notify admins (once per project/day).
create or replace function public.notify_sla_breaches()
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project record;
  v_admin record;
  v_count int := 0;
begin
  for v_project in
    select id, title from public.projects
    where status in ('submitted', 'under_review') and submitted_at < now() - interval '72 hours' and deleted_at is null
  loop
    for v_admin in select distinct user_id from public.user_roles where role in ('super_admin', 'admin') loop
      perform public.enqueue_notification(
        v_admin.user_id, 'admin.sla_breach',
        format('SLA breach: "%s" has waited more than 72h', v_project.title),
        null, '/approvals/' || v_project.id, jsonb_build_object('projectId', v_project.id),
        null, '{}'::jsonb, v_project.id || ':' || current_date
      );
      v_count := v_count + 1;
    end loop;
  end loop;
  return v_count;
end;
$$;

-- Daily digest: one outbox row per user with unread digest-eligible notifications.
create or replace function public.enqueue_daily_digests()
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  insert into public.outbox (topic, payload, idempotency_key)
  select
    'email',
    jsonb_build_object(
      'template', 'weekly-digest',
      'to', p.email,
      'toName', p.full_name,
      'recipientProfileId', p.id,
      'identity', 'noreply',
      'props', jsonb_build_object(
        'firstName', split_part(coalesce(p.full_name, ''), ' ', 1),
        'items', (
          select jsonb_agg(jsonb_build_object('title', n.title, 'href', n.href) order by n.created_at desc)
          from public.notifications n
          where n.user_id = p.id and n.read_at is null and n.created_at > now() - interval '1 day'
        )
      )
    ),
    'digest:' || p.id || ':' || current_date
  from public.profiles p
  where exists (select 1 from public.notification_preferences np where np.user_id = p.id and np.digest)
    and exists (select 1 from public.notifications n where n.user_id = p.id and n.read_at is null and n.created_at > now() - interval '1 day')
  on conflict (idempotency_key) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.notify_sla_breaches() from anon, authenticated, public;
revoke execute on function public.enqueue_daily_digests() from anon, authenticated, public;

select cron.schedule('outbox-reclaim', '*/5 * * * *', $$select public.reclaim_outbox()$$);
select cron.schedule('sla-breaches', '0 * * * *', $$select public.notify_sla_breaches()$$);
-- 08:00 IST = 02:30 UTC
select cron.schedule('daily-digest', '30 2 * * *', $$select public.enqueue_daily_digests()$$);
-- Retention (DPDP): purge delivered outbox rows after 30 days, verification logs after 1 year.
select cron.schedule('retention', '15 3 * * *', $$
  delete from public.outbox where status = 'sent' and processed_at < now() - interval '30 days';
  delete from public.certificate_verifications where created_at < now() - interval '365 days';
  delete from public.sessions_audit where created_at < now() - interval '180 days';
$$);
