# BuildX Database Audit

## Existing schema

Core identity tables include `profiles`, `departments`, `institutions`, `academic_years`, `skills`, `roles`, `permissions`, `user_roles`, `student_registry` (added by migration), and `education_details` (added by migration).

Core project tables include `projects`, `project_members`, `teams`, `team_members`, `project_media`, `project_links`, `project_tags`, `project_tech_stacks`, `project_status_history`, `project_reviews`, `review_scores`, and `project_comments`.

Other existing areas include certificates, events, notifications, email, support tickets, CRM, audit logs, media assets and background jobs.

## Status lifecycle

The implemented state machine is:

`draft -> submitted -> under_review -> approved/rejected/revision_required`

Revision requested and the new change-request tables cover additional-information requests. A member response is submitted through `project_change_responses`, which returns the project to review through the existing `submitted` resubmission flow.

## Migration added

`20261212000013_profile_workflow_extensions.sql` is additive:

- Adds a unique partial index for non-null `profiles.roll_number`.
- Adds `student_registry`.
- Adds `education_details`.
- Adds `project_review_events`.
- Adds `project_change_requests`.
- Adds `project_change_responses`.
- Enables RLS and adds owner/staff policies.
- Attaches standard `updated_at` triggers.

`20261212000014_buildx_workflow_rpcs.sql` adds explicit workflow RPCs:

- `validate_buildx_signup`
- `verify_buildx_student`
- `submit_buildx_project`
- `review_buildx_project`
- `respond_to_project_change_request`
- `enforce_svce_email_domain`

`20261212000015_auth_role_reliability.sql` repairs authentication role provisioning:

- Recreates `get_my_access()` with explicit grants.
- Recreates `handle_new_user()` and the Auth trigger.
- Upserts SVCE student registry metadata where roll number metadata exists.

`20261212000016_student_profile_extensions.sql` adds student-owned profile records:

- `professional_links`
- `certifications`
- `achievements`
- Ownership RLS policies
- Updated-at triggers

No table is dropped and no existing data is rewritten.

## RLS

The migrations enable RLS across public tables and use explicit policies plus authz functions. Project publication is restricted to `published` and `featured`. Staff operations require scoped permissions. Ownership is enforced for profiles, education records and project updates.

## Blockers

- Docker/Supabase local stack was not running, so `pnpm db:test` could not connect to `127.0.0.1:54322`.
- The new migration has not been applied or pgTAP-tested against a live local stack.
- `pnpm db:types` should be run against the local stack before production use.
- Production credentials and migration approval were not provided.
