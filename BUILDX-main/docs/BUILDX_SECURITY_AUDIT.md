# BuildX Security Audit

## Authentication

- Student and admin Next.js applications use Supabase SSR cookies and session refresh middleware.
- The portal redirects staff accounts to the admin subdomain.
- Admin middleware requires staff roles and layouts/actions recheck permissions.
- Supabase Auth domain enforcement is implemented for `@svce.edu.in` students and invite-only non-student accounts.
- Privileged role assignment is restricted by database permissions and `roles:write`.

## Authorization

- Server actions authenticate and permission-check before mutation.
- Project transitions use `transition_project_status` with role and scope checks.
- Review actions record the Supabase-authenticated actor.
- RLS protects direct database access.

## Secrets

- Supabase publishable keys are browser-safe.
- `SUPABASE_SECRET_KEY`, R2 credentials and Resend credentials remain server-only variables.
- No real secret was added to source or environment examples.

## Storage

- Upload rules enforce public/private bucket selection, MIME types and limits.
- Browser uploads receive server-generated R2 object keys and short-lived presigned URLs.
- Public bucket is appropriate for avatars and project media.
- Certificate PDFs and inbound mail remain private.
- Private download URLs are short-lived and server-generated.

## Known security blockers

- Live RLS/pgTAP tests require a running local Supabase stack.
- Admin and portal environment secrets are not available to the agent and must be configured in Vercel.
- Resend and R2 credentials must be production values and must never be sent to browser bundles.
- Public Vite comments/prototype interactions must remain clearly non-authoritative and should be migrated or removed before production claims.
