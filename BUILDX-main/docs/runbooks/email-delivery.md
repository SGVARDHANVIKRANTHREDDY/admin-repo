# Runbook: emails not arriving

1. **Is the worker running?** Admin → Jobs & health (or `select job, status, finished_at from job_runs order by started_at desc limit 20;`).
2. **Stuck or dead outbox rows?**
   ```sql
   select status, count(*), min(next_attempt_at) from outbox group by status;
   select id, attempts, last_error from outbox where status in ('pending','dead') order by created_at desc limit 20;
   ```
   - `last_error` mentions `identity` → the sender identity is inactive/missing (`email_identities`).
   - 429 / 5xx → Resend incident or rate limit; rows retry automatically with backoff.
   - Retry dead rows after fixing the cause: `update outbox set status='pending', attempts=0, next_attempt_at=now() where status='dead' and id = '…';`
3. **Delivered but not received?** `select status from email_messages where to_email = '…' order by created_at desc;`
   - `suppressed` → address is in `email_suppressions` (bounce/complaint/unsubscribe). Remove only with the user's consent.
   - `bounced` → check `email_events.payload` for the bounce reason.
4. **Domain auth failing?** Re-check DNS against `docs/email-setup.md`; Resend → Domains must show _Verified_.
