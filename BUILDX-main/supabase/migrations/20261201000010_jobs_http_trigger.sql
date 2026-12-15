-- =============================================================================
-- 0010 · Serverless job runner trigger (free-tier friendly, ADR 0004)
-- Every minute, if there is queued work, pg_cron + pg_net POST to the admin app's
-- /api/cron/jobs route, which drains the email outbox and the certificates queue.
-- Configure once per environment (SQL editor), values are kept encrypted in Vault:
--   select vault.create_secret('https://admin.buildxsvce.me/api/cron/jobs', 'jobs_endpoint_url');
--   select vault.create_secret('<same value as CRON_SECRET in Vercel>', 'cron_secret');
-- Until both secrets exist this is a no-op (e.g. local dev, where `pnpm jobs:dev` runs instead).
-- =============================================================================

create extension if not exists pg_net with schema extensions;

create or replace function public.trigger_jobs_endpoint()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_has_work boolean;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'jobs_endpoint_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  -- Skip the HTTP call entirely when idle (keeps serverless invocations near zero).
  select exists (select 1 from public.outbox where topic = 'email' and status = 'pending' and next_attempt_at <= now())
      or exists (select 1 from pgmq.q_certificates where vt <= now())
    into v_has_work;
  if not v_has_work then
    return;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.trigger_jobs_endpoint() from anon, authenticated, public;

select cron.schedule('run-jobs', '* * * * *', $$select public.trigger_jobs_endpoint()$$);
