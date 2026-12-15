# ADR 0002 — Host the Next.js apps on Vercel

- Status: Accepted · 2026-12

## Context

We need zero-ops hosting for three Next.js 16 apps, preview deployments per PR, and first-class
support for Cache Components, `proxy.ts`, and on-demand revalidation. The team has no SRE capacity.

## Decision

Deploy `apps/web`, `apps/portal`, `apps/admin` as three Vercel projects from this monorepo (Root
Directory = each app, "Include files outside root" on). Domains: `buildxsvce.me` (+ `www` redirect),
`app.buildxsvce.me`, `admin.buildxsvce.me`. Region: `bom1` (Mumbai), close to Supabase `ap-south-1`.
Background jobs run **serverlessly** on the admin project: Supabase `pg_cron` + `pg_net` POST to
`/api/cron/jobs` every minute when work is queued (free on Hobby; Vercel Cron on Hobby only allows
daily schedules). The same handlers also run as a long-lived CLI (`services/jobs`) for local dev or a
container if volume ever outgrows a 60-second function. `services/email-inbound-worker` runs on Cloudflare Workers.

## Alternatives

- Cloudflare Pages / OpenNext — viable later; Cache Components support lagged at decision time.
- Self-hosted Node on a VM — cheapest, but no previews and the team would own patching.

## Consequences

- Vercel Git integration builds previews per app per PR; `preview.yml` smoke-tests them.
- If DNS is on Cloudflare (required for Email Routing), Vercel records must be **DNS only** (grey cloud).
- Vendor lock-in is limited: nothing uses Vercel-only APIs besides deployment.
