# BuildX Frontend-to-Supabase Connection Report

## Current integration status

The source-level integration has been aligned with the inspected production schema for supported student, admin, and public routes. All three applications pass local production builds. Unsupported legacy admin email/job/webhook endpoints are explicitly disabled with HTTP 410 rather than pretending to process data. No student/admin feature workflow has been live-tested, no production writes were made, and no migration was applied.

See [BUILDX_FEATURE_DATABASE_MAPPING.md](./BUILDX_FEATURE_DATABASE_MAPPING.md) for the current feature matrix and exact status of each route. The schema inventory is in [BUILDX_PRODUCTION_SCHEMA_MAP.md](./BUILDX_PRODUCTION_SCHEMA_MAP.md).

## Executive status

The Supabase CLI is linked to production project `gvvncczdkfafqdzfbnfn`; read-only schema inspection succeeded. Portal authentication, profile, education, skills, achievements, links, project submission/review, teams, notifications, and student support code has been aligned in part with the live schema. These integrations are not proof of persistence or authorization: no real account workflow was exercised.

The complete acceptance criteria are not met. The public web/admin integrations remain untested against real accounts, some features have no live production structure, Vercel deployment settings remain unverified, and authenticated RLS behavior remains unverified.

## Confirmed root cause

The live database already contains an application schema, but no `supabase_migrations` schema/ledger. CLI migration versions `20261201000001` through `20261212000016` all show blank remote versions. The existing production schema is therefore not a blank database and is not tracked by this repository's migration history.

Read-only inspection confirmed `projects` has `id`, `title`, `description`, `submission_type`, `category`, `technologies`, `github_url`, `demo_url`, `cover_image_path`, `submitted_by`, `status`, `review_notes`, `reviewed_by`, `submitted_at`, `updated_at`, `published_at`, and `cover_media_asset_id`. It does not have the repository-assumed `slug`, `tagline`, `owner_id`, `department_id`, `team_id`, or `deleted_at`.

Other verified live schema differences:

- `profiles` lacks `email`, `handle`, `department_id`, `graduation_year`, `visibility`, and `onboarded_at`.
- Student-owned details live in `student_skills`, `student_achievements`, `student_certifications`, and `student_professional_links`, keyed by `student_id`.
- `education_details` is keyed by `user_id` and has `program`, `semester`, and `expected_graduation_year`.
- Teams, support, notifications, events, and certificates use `buildx_*` table names.
- Live `user_roles` has only `id`, `user_id`, `role`, and `created_at`; the live admin role is `buildx_admin`.
- Live project workflow RPC signatures differ from repository callers. `submit_buildx_project` creates a submission from fields/member IDs, `review_buildx_project` takes `(p_project_id, p_action, p_comments)`, and `respond_to_project_change_request` takes `(p_request_id, p_response_text, p_attachment_paths)`.

The shared query in `packages/db/src/queries/projects.ts` and public web query in `apps/web/src/services/publicProjectsService.ts` filter by live `status='approved'` and non-null `published_at`. The public web mapper selects only live project columns and does not synthesize department, author, views, likes, or image data.

## Client corrections

- Shared browser client uses the publishable/anon key resolution helper.
- Shared Next.js server client is bound to request cookies.
- Proxy refreshes Supabase SSR cookies.
- Portal and admin environment validation requires at least one non-empty publishable-key or anon-key alias (except builds explicitly using `SKIP_ENV_VALIDATION`).
- Vite and shared clients trim values and fall through from blank publishable aliases to anon-key aliases.
- Portal and admin CSP setup now uses the validated Supabase URL instead of silently falling back to localhost.
- The existing public BuildX login/signup UI authenticates with Supabase using the SSR browser cookie client; the shared session lets the portal route users by role. Legacy `/home` and `/dashboard` wait for session restoration, then send signed-out visitors to the branded `/login` page and signed-in visitors to the portal root; the fake dashboard was removed.
- Admin proxy same-path legacy redirects were removed; protected console routes now reach the sign-in screen without redirect loops.
- Local `.env.local` files for all three applications point to the same project reference and contain a public key alias; secret values were not displayed. Vercel configuration was not accessible.
- Cookie domains are omitted in development and shared only in production, avoiding invalid localhost cookie scope.

## Supabase project

- URL: `https://gvvncczdkfafqdzfbnfn.supabase.co`
- Reference: `gvvncczdkfafqdzfbnfn`

No credentials or secret values are printed or committed.

## Route and feature matrix

| Feature                                              | Supabase operation                                                                  | Current status                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Student registration/login                           | Supabase Auth, Auth triggers, `user_roles`                                          | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Profile, education, skills, links, achievements      | `profiles`, `education_details`, `student_*` tables                                 | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Student certificate listing                          | `buildx_certificates`                                                               | CONNECTED BUT NOT LIVE-TESTED for listing; not full issue/download workflow             |
| Student discovery                                    | `search_buildx_students`                                                            | NOT IMPLEMENTED as a general discovery route; teammate search is connected              |
| Project submission and status                        | `submit_buildx_project`, `projects`, `project_members`                              | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Change requests and responses                        | `review_buildx_project`, `respond_to_project_change_request`, change-request tables | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Teams and invitations                                | `buildx_teams`, `buildx_team_members`, `buildx_team_invitations`, invitation RPCs   | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Notifications                                        | `buildx_notifications`                                                              | CONNECTED BUT NOT LIVE-TESTED; preferences BLOCKED                                      |
| Student support requests                             | `buildx_support_tickets`, `buildx_support_messages`                                 | CONNECTED BUT NOT LIVE-TESTED for student creation/listing                              |
| Legacy email inbox/outbox, cron jobs, email webhooks | No verified production workflow backing these endpoints                             | BLOCKED; endpoints return HTTP 410                                                      |
| Admin dashboard                                      | Counts from `user_roles`, `projects`, `profiles`, `buildx_support_tickets`          | CONNECTED BUT NOT LIVE-TESTED for available metrics; department/SLA metrics unavailable |
| Admin review queue/actions/history                   | `get_buildx_admin_projects`, `review_buildx_project`, `project_review_events`       | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Admin support inbox/replies                          | `buildx_support_tickets`, `buildx_support_messages`                                 | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Admin certificate list/issue/revoke                  | `buildx_certificates`, `issue_buildx_certificate`, `revoke_buildx_certificate`      | CONNECTED BUT NOT LIVE-TESTED; PDF/storage blocked                                      |
| Public approved projects                             | `projects` with approved status and `published_at`                                  | CONNECTED BUT NOT LIVE-TESTED                                                           |
| Public project filters/categories                    | `projects.category`, `title`, `description`                                         | Shared query CONNECTED BUT NOT LIVE-TESTED                                              |
| Featured projects/public team names                  | No verified featured status/column or public name mapping                           | BLOCKED                                                                                 |
| Public FAQs                                          | `faqs` table absent                                                                 | BLOCKED                                                                                 |
| Storage uploads/downloads                            | No application Storage buckets                                                      | BLOCKED                                                                                 |

## Public query caveat

The shared query in `packages/db/src/queries/projects.ts` and the public query in `apps/web/src/services/publicProjectsService.ts` both filter by live `status='approved'` and non-null `published_at`. The public web mapper selects only live project columns and does not synthesize department, author, views, likes, FAQ, or image data.

## Environment variables

Portal and admin:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_ADMIN_URL`
- `NEXT_PUBLIC_COOKIE_DOMAIN`

Public web:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY`
- `VITE_PORTAL_URL`

## Migration status

No migration was applied. Remote catalog queries showed a populated schema without a migration ledger. `migration list --remote` reports all repository versions with blank remote versions; this is migration-history drift, not evidence that the remote database is empty.

Do not run `db push`, migration repair, or migrations 1–16 against production. The repository migrations assume a different schema. Migrations 13–16 specifically conflict with existing profile/project tables, and migration 14 contains invalid PL/pgSQL endings. Any database changes require an additive reconciliation migration authored for the inspected live schema and a verified backup.

Supabase CLI:

- Repository dev dependency is available.
- Authenticated and linked to production project `gvvncczdkfafqdzfbnfn`.
- Read-only SQL schema inspection succeeded.
- Remote `supabase_migrations` ledger is absent.

## Test results

Latest local checks in this reporting pass:

| Exact command                                                                                                                                                | Result                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @buildx/db typecheck`                                                                                                                         | Passed                                                                                                        |
| `pnpm --filter @buildx/db lint`                                                                                                                              | Passed                                                                                                        |
| `pnpm --filter buildx-student-frontend typecheck`                                                                                                            | Passed                                                                                                        |
| `pnpm --filter buildx-student-frontend exec vitest run src/lib/auth-redirect.test.ts`                                                                        | Passed: 6 student/admin redirect tests                                                                        |
| `pnpm --filter buildx-student-frontend lint`                                                                                                                 | Passed                                                                                                        |
| `pnpm --filter buildx-student-frontend build`                                                                                                                | Passed                                                                                                        |
| `pnpm --filter react-example lint`                                                                                                                           | Passed (`tsc --noEmit`)                                                                                       |
| `pnpm --filter ai-studio-applet typecheck`                                                                                                                   | Passed                                                                                                        |
| `pnpm --filter @buildx/auth test`                                                                                                                            | Passed: 2 files, 6 tests                                                                                      |
| `pnpm --filter ai-studio-applet lint`                                                                                                                        | Passed                                                                                                        |
| `pnpm --filter ai-studio-applet build`                                                                                                                       | Passed                                                                                                        |
| `pnpm --filter react-example build`                                                                                                                          | Passed with existing Vite config-loader/chunk-size warnings                                                   |
| Shared Supabase env fallback check (Node + TypeScript transpilation)                                                                                         | Passed; no key values printed                                                                                 |
| Admin localhost route check (`/students`, `/departments`, `/approvals`, `/inbox`, `/events`, `/reports`, `/settings`, `/tickets`, `/dashboard`, `/projects`) | Passed: all resolved to sign-in without redirect loops                                                        |
| Public browser check (signed-out `/home`)                                                                                                                    | Passed: `/home` redirected to `/login` and rendered the branded BuildX sign-in form after session restoration |

Earlier read-only schema/RLS/function/trigger inspection and public Supabase connectivity succeeded; an earlier anonymous approved-project probe returned zero rows. No current production student/admin login, profile/project write, admin review, RLS-negative test, Storage test, or full production build was executed.

## Remaining manual actions

1. Use isolated student/admin accounts to test Auth, RLS, profile, projects, review, support, certificates, and persistence after a fresh login.
2. Verify each Vercel application's environment variables, Supabase Auth callback/redirect URLs, cookie domain, and runtime logs. These settings were not accessible in this pass.
3. Decide whether to implement `student_certifications`, notification preferences, FAQs, featured-project selection, and other missing product structures; submit only additive migration proposals for review and approval.
4. Configure and test Storage only after approved buckets and policies exist. Legacy email/job/webhook endpoints remain disabled until a verified production backing is available.
