# BuildX Architecture Audit

## Repository

- Monorepo: pnpm 10 with Turborepo.
- Public app: `apps/web`, Vite/React, port 3000.
- Student app: `apps/portal`, Next.js, port 3001.
- Admin app: `apps/admin`, Next.js, port 3002.
- Shared packages: `@buildx/auth`, `@buildx/db`, `@buildx/validators`, `@buildx/storage`, `@buildx/email`, `@buildx/notifications`, `@buildx/certificates`, `@buildx/ui`, `@buildx/utils`.

## Dependency map

- Authentication: `@buildx/auth` wraps Supabase SSR and shared role/permission helpers.
- Data: `@buildx/db` contains typed clients and project/profile queries.
- Validation: `@buildx/validators` mirrors database enums and action schemas.
- Storage: `@buildx/storage` presigns Cloudflare R2 uploads and applies MIME/size rules.
- Email: `@buildx/email` contains Resend, HMAC, templates and outbox integration.
- Portal/admin: server components and server actions use cookie-based Supabase clients.
- Web: Vite public app uses the publishable Supabase key for approved-project reads.

## Baseline

The Git worktree was clean on `main` at the start of the audit.

Resolved baseline issues:

- Outdated `buildx_admin` role literal replaced with real database roles.
- Exported `isStaffRole` from `@buildx/auth`.
- Added public web `@supabase/supabase-js` dependency and browser Supabase client.
- Fixed public project loader export and required `Project` fields.
- Removed R2-only server validation from the student portal environment.
- Added publishable-key fallback handling to the Vite app.
- Replaced the portal Explore mock-store view with live Supabase showcase queries.

## Remaining architecture work

- Several portal placeholder routes remain intentionally placeholder-backed: board, events, help, mentors, network and portfolio.
- The public Vite app still contains prototype/local data for comments and some visitor features; project discovery now uses Supabase.
- Supabase types should be regenerated after migrations are applied.
