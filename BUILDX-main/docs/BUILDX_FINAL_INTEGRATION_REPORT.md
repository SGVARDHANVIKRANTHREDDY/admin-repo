# BuildX Final Frontend–Supabase Integration Report

## Executive status

**Production readiness: NOT ACHIEVED.** Source-level integrations now target the inspected production schema for the supported student, admin, and public workflows, and all three applications pass local production builds. Admin email/job/webhook processing that lacks verified production backing has been disabled rather than represented as functional. No authenticated production workflow was live-tested, no production writes or migrations were performed, and Vercel deployment settings were not accessible for verification.

The live database remains the source of truth. Its inspected structure is in [BUILDX_PRODUCTION_SCHEMA_MAP.md](./BUILDX_PRODUCTION_SCHEMA_MAP.md); feature-level targets and status are in [BUILDX_FEATURE_DATABASE_MAPPING.md](./BUILDX_FEATURE_DATABASE_MAPPING.md). The migration plan remains **NOT APPROVED / NOT EXECUTED**.

## Files changed for integration

### Public website

- `apps/web/src/services/publicProjectsService.ts`: public project reads now select only live project columns and filter `status='approved'` with non-null `published_at`; unavailable presentation fields are not synthesized. FAQ access reports that production has no FAQ table.
- `apps/web/src/types.ts`, `apps/web/src/pages/ProjectsDirectoryPage.tsx`, `apps/web/src/pages/ExploreDiscoveryPage.tsx`, `apps/web/src/pages/ProjectDetailsPage.tsx`, `apps/web/src/pages/DashboardHomePage.tsx`, `apps/web/src/pages/LandingPage.tsx`, `apps/web/src/pages/MyProjectsPage.tsx`, `apps/web/src/pages/StudentProfilePage.tsx`, `apps/web/src/pages/UploadAndGuidancePage.tsx`, `apps/web/src/services/discussionService.ts`, `apps/web/src/App.tsx`: updated public project presentation for unavailable live-schema fields.
- `apps/web/src/pages/LandingPage.tsx`, `apps/web/src/pages/ContactSupportPage.tsx`: public support submission now targets `buildx_support_tickets` for authenticated users; FAQ absence is shown instead of fabricated FAQ content.
- `apps/web/src/App.tsx`, `apps/web/src/pages/AuthSuitePage.tsx`, `apps/web/src/lib/supabase.ts`: restored the existing BuildX login/signup UI and connected password, signup, and email-link flows to Supabase; the SSR browser client shares auth cookies with portal/admin. Legacy `/home` and `/dashboard` wait for session restoration, then route signed-out visitors to the branded `/login` page and signed-in visitors to the portal for role-based dashboard handling; the mock dashboard was removed.
- `apps/admin/src/proxy.ts`, `packages/db/src/config.ts`: removed admin proxy self-redirects and ignore the production cookie domain during local development, preventing dashboard redirect loops on localhost.

### Student portal and shared database

- `apps/portal/src/app/onboarding/actions.ts`: verifies that the profile row was actually updated before completing onboarding.
- Existing portal work in profile, education, skills, professional links, achievements, project submission/details, change-request response, teams/invitations, notifications, certificates, and support uses the live tables/RPCs listed in the feature mapping.
- `packages/db/src/queries/people.ts`: profile/link/student queries use live schema structures; admin student rows no longer imply absent profile fields.
- `apps/portal/src/app/(app)/projects/[id]/page.tsx`: removed an unused status-label import.

### Admin

- `apps/admin/src/lib/admin-dashboard.ts`, `apps/admin/src/app/(console)/page.tsx`, `apps/admin/src/app/(console)/reports/page.tsx`: dashboard counts use live `user_roles`, `projects`, `profiles`, and `buildx_support_tickets`; unsupported department/SLA metrics are no longer reported as live metrics.
- `apps/admin/src/app/(console)/inbox/page.tsx`, `apps/admin/src/app/(console)/inbox/[id]/page.tsx`, `apps/admin/src/app/(console)/inbox/[id]/thread-controls.tsx`, `apps/admin/src/app/(console)/inbox/actions.ts`, `apps/admin/src/lib/nav.ts`: replaced the unsupported email-thread inbox workflow with admin support-ticket listing and replies through live support tables and `tickets:read`/`tickets:write` authorization.
- `apps/admin/src/app/(console)/certificates/page.tsx`, `apps/admin/src/app/(console)/certificates/actions.ts`, `apps/admin/src/app/(console)/certificates/certificate-forms.tsx`: certificate listing, issue, and revoke use `buildx_certificates` and the live RPCs.
- `apps/admin/src/app/(console)/students/page.tsx`, `apps/admin/src/app/(console)/students/students-table.tsx`: removed columns not present in the production profile schema.
- `apps/admin/src/app/api/cron/jobs/route.ts`, `apps/admin/src/app/api/webhooks/inbound/route.ts`, `apps/admin/src/app/api/webhooks/resend/route.ts`: unsupported job and email webhook endpoints return `410 Gone` with an explicit unavailable response. The unused legacy admin Supabase client was removed.
- `apps/portal/src/env.ts`, `apps/admin/src/env.ts`, `apps/portal/src/proxy.ts`, `apps/admin/src/proxy.ts`, `apps/web/src/lib/supabase.ts`, `packages/db/src/config.ts`: normalize blank values, resolve the publishable/anon key aliases consistently, require a configured public key in the Next apps, and remove proxy fallbacks to a local Supabase URL.

## Frontend routes and persistence targets

| Feature                                                               | Production tables / RPCs                                                              | Status                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Portal signup, login, role lookup                                     | Supabase Auth triggers; `profiles`; `user_roles` (`buildx_admin` normalized as admin) | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Onboarding and personal profile                                       | `profiles`, `student_profile_settings`, `student_professional_links`                  | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Education                                                             | `education_details(user_id, ...)`                                                     | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Skills                                                                | `student_skills`                                                                      | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Achievements                                                          | `student_achievements`                                                                | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Student certification records                                         | `student_certifications`                                                              | **NOT IMPLEMENTED** as a verified full save/retrieve route                             |
| Issued certificate listing                                            | `buildx_certificates`                                                                 | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Teammate search                                                       | `search_buildx_students(search_text)`                                                 | **CONNECTED BUT NOT LIVE-TESTED**; this is not general student discovery               |
| General student discovery                                             | No complete route/service verified                                                    | **NOT IMPLEMENTED**                                                                    |
| Individual/team project submission                                    | `submit_buildx_project(...)`, `projects`, `project_members`                           | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Project status, details, review events                                | `projects`, `project_members`, `project_review_events`                                | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Student change-request response                                       | `respond_to_project_change_request(...)`, `project_change_responses`                  | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Team membership and invitations                                       | `buildx_teams`, `buildx_team_members`, `buildx_team_invitations`, invitation RPCs     | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Notifications                                                         | `buildx_notifications`                                                                | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Notification preferences                                              | No live preference table/RPC                                                          | **BLOCKED** pending an approved additive migration                                     |
| Student support requests                                              | `buildx_support_tickets`, `buildx_support_messages`                                   | **CONNECTED BUT NOT LIVE-TESTED**; submission requires an authenticated user           |
| Admin dashboard counts                                                | `user_roles`, `projects`, `profiles`, `buildx_support_tickets`                        | **CONNECTED BUT NOT LIVE-TESTED** for available aggregate counts                       |
| Admin project queue and details                                       | `get_buildx_admin_projects()`, `projects`, `project_members`, change-request tables   | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Admin approve/reject/request changes                                  | `review_buildx_project(p_project_id, p_action, p_comments)`                           | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Student response and review history                                   | `project_change_responses`, `project_review_events`                                   | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Admin support inbox and replies                                       | `buildx_support_tickets`, `buildx_support_messages`                                   | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Admin certificate issue/revoke                                        | `issue_buildx_certificate`, `revoke_buildx_certificate`, `buildx_certificates`        | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Legacy email inbox/outbox, cron jobs, inbound/outbound email webhooks | No verified production workflow wired to these legacy endpoints                       | **BLOCKED**; endpoints are explicitly disabled with HTTP 410                           |
| Admin audit-log viewer                                                | `buildx_audit_logs` exists; complete route integration not verified                   | **NOT IMPLEMENTED**                                                                    |
| Public approved project list/details                                  | `projects` with `status='approved'` and `published_at IS NOT NULL`                    | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Public category/search filtering                                      | `projects.category`, `title`, `description`, `technologies`                           | **CONNECTED BUT NOT LIVE-TESTED**                                                      |
| Featured-project selection                                            | No featured field/status verified                                                     | **BLOCKED**; homepage displays recent approved projects, not a separately featured set |
| Public team names                                                     | No approved public profile-name relationship confirmed                                | **BLOCKED** to avoid exposing private student data                                     |
| Public FAQs                                                           | No production `faqs` table                                                            | **BLOCKED** pending a reviewed migration or a separately approved source               |
| Storage uploads and private certificate files                         | No application Storage buckets/policies found                                         | **BLOCKED**                                                                            |
| Department dashboard breakdown and SLA metrics                        | No live project department field or SLA configuration                                 | **BLOCKED**                                                                            |

No feature is classified **CONNECTED AND LIVE-TESTED** because there were no real-account end-to-end production tests.

## Persistence, permissions, and security verification

- **Production reads:** catalog/schema, function, trigger, and RLS policy inspection was previously completed read-only. Public Supabase connectivity succeeded earlier; an earlier anonymous approved-project probe returned zero rows.
- **Production writes/read-back:** none performed. Profile updates, education/skills writes, submission, review, certificate issuance/revocation, support tickets, and replies were not persisted against production test accounts.
- **RLS:** all inspected public tables have RLS enabled. No current negative/positive RLS tests using student, administrator, and anonymous identities were run.
- **Authentication:** source code uses Supabase Auth and live role columns; real login/logout/refresh redirects were not tested.
- **Secrets:** no service-role key was added to browser code or printed in this report.
- **Database changes:** no migrations, migration repairs, resets, destructive SQL, or production schema writes were run. Do not push migrations 1–16.

## Validation results

| Exact command                                                                                                                                           | Result                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @buildx/db typecheck`                                                                                                                    | Passed                                                                                                                  |
| `pnpm --filter @buildx/db lint`                                                                                                                         | Passed                                                                                                                  |
| `pnpm --filter buildx-student-frontend typecheck`                                                                                                       | Passed                                                                                                                  |
| `pnpm --filter buildx-student-frontend exec vitest run src/lib/auth-redirect.test.ts`                                                                   | Passed: 6 tests for student/admin redirect behavior                                                                     |
| `pnpm --filter ai-studio-applet typecheck`                                                                                                              | Passed after removing same-path proxy redirects                                                                         |
| Local route check: admin `/students`, `/departments`, `/approvals`, `/inbox`, `/events`, `/reports`, `/settings`, `/tickets`, `/dashboard`, `/projects` | All completed at the expected sign-in page (HTTP 200); no redirect loop                                                 |
| Local browser check: signed-out public `/home`                                                                                                          | Passed: redirected to `/login` and rendered the existing branded BuildX sign-in form after Supabase session restoration |
| `pnpm --filter buildx-student-frontend lint`                                                                                                            | Passed                                                                                                                  |
| `pnpm --filter buildx-student-frontend build`                                                                                                           | Passed                                                                                                                  |
| `pnpm --filter ai-studio-applet typecheck`                                                                                                              | Passed                                                                                                                  |
| `pnpm --filter ai-studio-applet lint`                                                                                                                   | Passed                                                                                                                  |
| `pnpm --filter ai-studio-applet build`                                                                                                                  | Passed                                                                                                                  |
| `pnpm --filter react-example lint`                                                                                                                      | Passed (`tsc --noEmit`)                                                                                                 |
| `pnpm --filter react-example build`                                                                                                                     | Passed; Vite reported config-loader and chunk-size warnings                                                             |
| `pnpm --filter @buildx/auth test`                                                                                                                       | Passed in prior validation: 2 test files, 6 tests                                                                       |
| Shared Supabase env fallback check (Node + TypeScript transpilation)                                                                                    | Passed; blank preferred aliases correctly fall through, and values were not printed                                     |

## Remaining work and deployment requirements

1. Use isolated real student/admin accounts to test auth, profile, education, skills, links, achievements, project submission, review, requested changes, response, public listing, support, certificates, and positive/negative RLS. Verify writes by reading them back after a fresh login.
2. Verify each Vercel deployment separately: public URL/key, portal URL/key and callback URLs, admin URL/key and callback URLs, allowed redirect URLs in Supabase Auth, cookie/domain behavior, and production runtime logs. Local `.env.local` files point all three apps at project `gvvncczdkfafqdzfbnfn` and contain a public-key alias; Vercel settings were not accessible or verified.
3. Add a real save-and-read-back workflow for `student_certifications` if required by the product, distinct from issued BuildX certificates.
4. Decide requirements and submit reviewed additive migration proposals for notification preferences, FAQs, featured projects, or other genuinely missing features. Do not apply without explicit approval.
5. Configure and verify Storage buckets/policies before enabling asset uploads, image rendering from storage paths, PDF delivery, or certificate downloads.

## Migration and production-safety state

The remote migration ledger is absent and local migrations target a different schema. Migrations 13–16 were not applied and are unsafe to push as written. The reviewed plan in [BUILDX_MIGRATION_EXECUTION_PLAN.md](./BUILDX_MIGRATION_EXECUTION_PLAN.md) remains pending approval. This report does not authorize production changes.
