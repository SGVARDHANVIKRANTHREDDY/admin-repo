# BuildX Production Readiness

## Implementation status

- Monorepo typecheck and unit tests pass.
- Public web, student portal and admin portal production builds pass.
- Production/public mock sources removed from active application paths.
- Authentication role lookup includes typed failure reasons and direct role fallback.
- Additive migrations 13-16 are ready but remain unapplied.

## Remaining production blockers

- Live Supabase migrations have not been applied or pgTAP-tested.
- Docker Desktop/Supabase local stack is unavailable in this environment.
- Live authenticated student/admin accounts are required for end-to-end login and RLS tests.
- Server-only Supabase, R2 and Resend secrets must be configured in Vercel; no secret values are stored in this repository.

## Verified

- `pnpm install --frozen-lockfile` passes.
- `pnpm typecheck` passes.
- `pnpm lint` passes with existing warnings only.
- `pnpm test` passes.
- Student portal production build passes.
- Admin dashboard production build passes.
- Public Vite production build passes.

## Modified files

- `packages/auth/src/proxy.ts`
- `packages/auth/src/access.ts`
- `apps/portal/src/env.ts`
- `apps/portal/src/lib/auth-redirect.test.ts`
- `apps/portal/src/app/(app)/explore/page.tsx`
- `apps/web/package.json`
- `apps/web/.env.example`
- `apps/web/src/lib/supabase.ts`
- `apps/web/src/services/publicProjectsService.ts`
- `apps/web/src/pages/ProjectDetailsPage.tsx`
- `pnpm-lock.yaml`
- `supabase/migrations/20261212000013_profile_workflow_extensions.sql`
- `supabase/migrations/20261212000014_buildx_workflow_rpcs.sql`

## Migration

Apply `20261212000013_profile_workflow_extensions.sql` with Supabase migrations during a reviewed deployment. It is additive and does not drop or rewrite existing data. Production application must not be applied until duplicate roll numbers are checked and database backup/rollback approval is complete.

## Manual Vercel configuration

Portal:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_ADMIN_URL`
- `NEXT_PUBLIC_CDN_URL`
- `NEXT_PUBLIC_COOKIE_DOMAIN=.buildxsvce.me`
- `ALLOW_DEV_PASSWORD_LOGIN=false`

Admin:

- All public Supabase/application variables above.
- `SUPABASE_SECRET_KEY`
- R2 variables
- Resend variables if email is enabled
- `REVALIDATE_SECRET`
- `UNSUBSCRIBE_SECRET`
- `CRON_SECRET`
- `CERTIFICATE_HMAC_SECRET`
- `INBOUND_EMAIL_SECRET`

Public web:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY`
- `VITE_PORTAL_URL`
- `VITE_COOKIE_DOMAIN`

## Deployment blockers

- Local Docker/Supabase was unavailable, so database migrations and pgTAP tests were not executed.
- Live production Supabase credentials were not available.
- Domain mappings, auth redirect URLs, RLS tests and end-to-end login/review scenarios remain manual verification.
- Notification delivery must be validated with real Resend configuration.
- Cloudflare R2 bucket creation and public/private bucket policy configuration must be verified.
