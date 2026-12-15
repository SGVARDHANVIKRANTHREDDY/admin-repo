# BuildX Phase 1 and Authentication Repair Audit

## Inspected architecture

- Monorepo: pnpm/Turborepo with Vite public web, Next.js portal and Next.js admin applications.
- Authentication: Supabase Auth plus shared `@buildx/auth` and `@buildx/db` packages.
- Roles: database enum and `user_roles` assignments for `student`, `admin`, `super_admin` and existing staff roles.
- Project lifecycle: PostgreSQL state transition function plus project review/change-request tables.
- Public access: approved `published` and `featured` projects only.

## Confirmed root causes

1. Local `.env.local` mixed production URLs and `.buildxsvce.me` cookie domain with localhost, preventing or mismatching cookie persistence during local login.
2. `getAccess()` depended on `get_my_access()` and returned null whenever the session, RPC, role or RLS lookup failed. The login UI hid the underlying reason behind a generic role-verification message.
3. The role lookup had no role-assignment repair if `handle_new_user` had not provisioned `student` consistently.
4. Admin and student login redirects were not explicitly separated for every role.

## Authentication changes

- Browser, proxy and server clients use the same Supabase URL/publishable-key configuration.
- Supabase SSR cookies are used; no custom `bx-auth` cookie name remains.
- Production parent-domain cookies are enabled only from `NEXT_PUBLIC_COOKIE_DOMAIN`.
- Login verifies the confirmed student email and database role before redirect.
- `getAccess()` uses `get_my_access()` first, then direct role and permission-table lookup if RPC access fails.
- A database migration recreates `get_my_access()` and `handle_new_user()` and ensures student role/profile provisioning.
- Authenticated admin users go to the admin origin; authenticated students remain in the portal.
- Unauthorized staff roles cannot enter the portal or receive admin privileges.

## Database change

Migration: `20261212000015_auth_role_reliability.sql`

- Recreates `public.get_my_access()` with explicit security-definer behavior and grants.
- Recreates `public.handle_new_user()` to provision profiles and student/external-invite roles after Auth creation.
- Recreates the `on_auth_user_created` trigger.
- Upserts `student_registry` from registration metadata where roll number metadata exists.

This migration is additive and does not delete or rewrite existing users or projects.

## Manual Supabase action required

- Apply migration 15 to the existing production project only after database backup approval.
- Verify the Auth custom Access Token hook and Before-User-Created hook remain configured.
- Verify Auth redirect URLs include the three application URLs.
- Confirm existing users without `user_roles.student` are assigned only through an explicit, reviewed provisioning operation.

## Test evidence

- Shared auth and database package typechecks passed.
- Portal and admin production builds passed.
- Unauthenticated `/login?next=%2F` returned HTTP 200.
- Unauthenticated `/` returned HTTP 307 to `/login?next=%2F`.
- Live authenticated login and RPC verification remain blocked until Docker/Supabase and test accounts are available.
