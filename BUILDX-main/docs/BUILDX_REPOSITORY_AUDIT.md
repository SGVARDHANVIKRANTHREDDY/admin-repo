# BuildX Repository Audit

## Application inventory

- `apps/web`: Vite/React public application.
- `apps/portal`: Next.js student portal.
- `apps/admin`: Next.js administration application.
- `packages/auth`: shared Supabase authentication and role helpers.
- `packages/db`: shared Supabase clients and hand-maintained database types.
- `packages/validators`: shared Zod validation and enums.
- `packages/storage`: Cloudflare R2 storage helper.
- `packages/notifications`: notification UI/server helpers.
- `supabase/migrations`: chronological database migrations.

## Live Supabase read-only findings

The existing project reference is `gvvncczdkfafqdzfbnfn`.

Read-only public REST checks found:

- Supabase Auth health endpoint: reachable.
- `projects`: reachable through anonymous REST, with zero returned rows.
- `departments`, `profiles`, `user_roles`, `student_registry`, `education_details`, `project_members`, `project_change_requests`, `project_change_responses` and review-event tables: not anonymously readable, and may require authenticated access or migrations.
- `public_profiles`, `faqs`, `notifications`, `support_tickets`, `skills`, `roles`, `permissions` and `role_permissions`: HTTP 404 through the current anonymous REST schema, indicating those migrations may not be live.

This is evidence of migration drift, not proof of a missing production record. Live authenticated schema inspection requires a Supabase dashboard session or migration access.

## Authentication findings

- Supabase is the intended source of truth.
- Student, staff and admin roles are defined in migrations.
- `get_my_access()` exists in repository migrations.
- `handle_new_user()` and the Auth trigger exist in repository migrations.
- Current code has a fallback direct role lookup for deployments where the RPC is unavailable.
- Local environment has been corrected to separate localhost values and remove the parent-domain cookie setting.
- Live migration application could not be verified because Docker Desktop/Supabase was unavailable.

## Mock-data findings

- Production public mock project/team/comment datasets were removed.
- Portal seed-store and mock project editor/guidance implementation were removed.
- Legacy admin `apps/admin/app` APIs are blocked or redirected by the active admin proxy.
- `DEV_AUTH_BYPASS` remains an explicitly local-only escape hatch and is disabled in production.
- Test fixture and unit-test data remain isolated under test files.

## Critical blockers

- Docker Desktop is unavailable, so local migration and pgTAP execution cannot run.
- Anonymous REST access cannot inspect private tables or confirm the live migration state.
- Migration 15 has not been confirmed applied.
- Live role assignments for existing users cannot be verified without authenticated admin/database access.
- Live storage buckets, RLS policy behavior and Resend configuration cannot be verified without dashboard credentials.
