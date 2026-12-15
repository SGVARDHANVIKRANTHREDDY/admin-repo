# BuildX Live Supabase Backend Status

## Project

- Reference: `gvvncczdkfafqdzfbnfn`
- URL: `https://gvvncczdkfafqdzfbnfn.supabase.co`

## Environment

Local Next.js applications have been normalized to use `NEXT_PUBLIC_SUPABASE_URL` and either `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

The Vite public app accepts `VITE_SUPABASE_ANON_KEY` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

No service-role key is configured in browser or public application code.

## Live connectivity

Verified:

- Supabase Auth health endpoint is reachable.
- The hosted REST endpoint is reachable.
- Supabase CLI is authenticated and linked to production project `gvvncczdkfafqdzfbnfn`.
- Read-only SQL queries can inspect the live schema.
- Anonymous access can reach `projects`; the earlier probe returned zero rows.
- Auth user triggers are installed for signup validation, profile provisioning, and student-role assignment after email confirmation.

Not verified:

- Authenticated student/admin workflows.
- Live Auth role assignment with test accounts.
- Application behavior under live RLS.
- Live Storage buckets and policies.
- Live Resend/email configuration.

## Migration status

`supabase migration list --remote` reports local versions `20261201000001` through `20261212000016` with blank remote versions. The remote `supabase_migrations` schema and ledger table are absent, while the live project already has a populated application schema. This indicates the live schema was provisioned independently of this repository's migration history; blank CLI versions do not mean the database is empty.

No migration has been applied. Do not run `db push`, `migration repair`, or the existing migration set against production: they assume a different schema. In particular, migrations 13–16 assume columns/tables absent from the live schema, and migration 14 contains invalid PL/pgSQL block endings. An additive reconciliation plan must be authored against the inspected live schema before any database write.

The existing profile workflow migrations are:

- `20261212000013_profile_workflow_extensions.sql`
- `20261212000014_buildx_workflow_rpcs.sql`
- `20261212000015_auth_role_reliability.sql`
- `20261212000016_student_profile_extensions.sql`

## Live table reachability

Read-only catalog inspection confirmed public tables including `profiles`, `projects`, `project_members`, `project_review_events`, `project_change_requests`, `project_change_responses`, `student_registry`, `education_details`, `student_skills`, `student_achievements`, `student_certifications`, `student_professional_links`, `buildx_teams`, `buildx_team_members`, `buildx_team_invitations`, `buildx_support_tickets`, `buildx_support_messages`, and `buildx_notifications`.

The live schema differs materially from the repository's migration/type assumptions:

- `profiles` has no `email`, `handle`, `department_id`, `graduation_year`, `visibility`, or `onboarded_at`; it has `student_registry_id`, `full_name`, `headline`, `bio`, `avatar_path`, `roll_number`, and `phone_number`.
- `projects` uses `submitted_by`, `submission_type`, `technologies`, `review_notes`, and text status values such as `pending`/`changes_requested`; it has no `slug`, `tagline`, `owner_id`, `team_id`, or `deleted_at`.
- Student-owned data uses `student_*` tables and `student_id`, not the repository's `profile_skills`, `achievements`, and `professional_links` tables.
- Teams, support, notifications, events, and certificates use the `buildx_*` tables.
- Live RPCs include `submit_buildx_project` with project-creation arguments, `review_buildx_project(p_project_id, p_action, p_comments)`, and `respond_to_project_change_request(p_request_id, p_response_text, p_attachment_paths)`. These signatures differ from the current generated types and some callers.
- RLS is enabled on the inspected student/project/buildx tables. Authenticated workflows still require real test identities to verify policy behavior.

## Required manual actions

1. Establish a backed-up schema baseline for the production project.
2. Reconcile generated database types and every frontend query against the live catalog before applying any migration.
3. Use isolated student/admin test identities to verify login, profile, projects, review, support, storage, and RLS.
4. Configure and verify Storage and email delivery where required.

## Status summary

- Project linked: YES
- Environment normalized: YES
- Database reachable: YES
- Remote schema inspected: YES
- Migration ledger present: NO
- Required tables verified: PARTIAL; live schema differs from repository assumptions
- RLS catalog inspected: YES; authenticated behavior not tested
- Authentication live-tested: NO
- Student workflow live-tested: NO
- Admin workflow live-tested: NO
- Public data live-verified: PARTIAL
- Storage live-verified: NO
- Email live-verified: NO
