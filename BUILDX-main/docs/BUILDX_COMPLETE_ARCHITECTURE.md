# BuildX Complete Architecture

## Applications

- `apps/web`: Vite/React public application on port 3000.
- `apps/portal`: Next.js student application on port 3001.
- `apps/admin`: Next.js operations application on port 3002.
- `packages/auth`: shared session, role and permission helpers.
- `packages/db`: Supabase clients and database query types.
- `packages/validators`: shared Zod schemas and role/status enums.
- `packages/utils`: shared formatting and result utilities.

## Public data flow

The public homepage uses `publicSupabase` to query approved `published` or `featured` projects and then hydrates departments, creators, team members, media, tags and academic years. Published FAQ records come from `faqs`. No public project or homepage record is initialized from a client seed.

## Portal data flow

Portal pages use server-bound Supabase SSR clients and RLS. Protected layouts call `requireAccess`; mutations use server actions and database RPCs. Project status changes pass through `transition_project_status` or the explicit BuildX workflow RPCs.

## Admin data flow

Admin routes require server-side staff/admin permissions. Dashboard values come from RPC/table queries. Legacy `apps/admin/app` mock routes are redirected or return 410 by `apps/admin/src/proxy.ts`.
