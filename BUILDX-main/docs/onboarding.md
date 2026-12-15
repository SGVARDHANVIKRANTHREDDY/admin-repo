# Onboarding (≈30 minutes)

## Prerequisites

- Node 22 (`nvm use`), pnpm 10 (`corepack enable` or `npm i -g pnpm@10`)
- Docker Desktop (for local Supabase)
- Access: GitHub org team, Vercel team (read), Supabase project (dev), Cloudflare (platform team only)

## First run

No keys, database or Docker needed to see the apps:

```bash
npm install -g pnpm@10.34.9   # once per laptop
pnpm install
pnpm dev                      # web :3000 · portal :3001 · admin :3002
```

This uses `.env.development` (committed, placeholders only), which sets `DEV_AUTH_BYPASS=true`:
no sign-in, fake super-admin, empty data. Saving anything shows a "No database" message.

### With a real local database

```bash
pnpm db:start            # needs Docker Desktop; prints API URL + publishable/secret keys
pnpm db:reset            # applies migrations + seed data
pnpm db:types            # regenerate packages/db/src/database.types.ts from the local schema
```

Then create `.env.local` (git-ignored) with only what you override:

```bash
DEV_AUTH_BYPASS=false
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

and run `pnpm dev` again, plus `pnpm jobs:dev` in a second terminal for emails and certificates.
For anything shared or deployed, generate real secrets with `openssl rand -hex 32`; the values in
`.env.development` are public placeholders.

## Seeded accounts

`supabase/seed.sql` creates staff (super admin, admin, HoD, reviewer, faculty mentor, club lead,
principal), a partner, 30 students and 20 projects across every status. With
`ALLOW_DEV_PASSWORD_LOGIN=true` the portal login page shows a _Dev login_ panel; the shared dev password
is set in `seed.sql`. Or use the OTP flow and read the code from Inbucket at http://127.0.0.1:54324.

## Where things live

- Product docs: `docs/architecture.md`, ADRs in `docs/adr/`
- A new page: `apps/<app>/src/app/...` — copy a sibling, keep the guard (`requirePermission`) first.
- A new table: new migration (`pnpm db:diff <name>` or hand-written) + RLS policy + pgTAP test + `pnpm db:types`.
- A new email: `packages/email/src/templates/<key>.tsx` + register in `registry.ts`.

## Before your first PR

Read `docs/conventions.md`. Run `pnpm lint && pnpm typecheck && pnpm test`. Commits follow
Conventional Commits with a scope (`feat(portal): …`) — commitlint enforces it.
