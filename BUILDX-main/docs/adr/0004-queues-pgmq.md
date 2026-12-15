# ADR 0004 — Background work with Postgres (outbox + pgmq + pg_cron)

- Status: Accepted · 2026-12

## Context

Emails, certificate PDFs, digests and broadcasts must survive crashes and never double-send.
Adding Redis/SQS adds cost and another system for a student team to run.

## Decision

- **Transactional outbox** table for side effects caused by DB changes (written in the same transaction).
- **Supabase Queues (pgmq)** for bulk fan-out (`certificates`, `broadcasts`) with visibility timeouts.
- **pg_cron** for schedules (SLA breaches hourly, digests 08:00 IST, retention, outbox reclaim).
- Consumers live in `services/jobs` (`runJobsWithin`). In production they run inside the admin app's
  `/api/cron/jobs` route, triggered each minute by `pg_cron` → `pg_net` only when the outbox or queue has
  due work (migration `0010`); locally `pnpm jobs:dev` polls instead. All RPCs are `security definer`, service-role only.

## Consequences

- Exactly-once _effect_ via idempotency keys (DB unique + Resend idempotency header), at-least-once delivery.
- Throughput is bounded by Postgres; fine for campus scale (thousands/day). Revisit above ~50k jobs/day.
