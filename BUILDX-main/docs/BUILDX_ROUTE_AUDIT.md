# BuildX Route Audit

## Student portal

- `/`: protected dashboard, real projects/certificates/events/profile counts.
- `/login`, `/auth/*`, `/onboarding`: public/auth flow.
- `/profile`, `/settings/profile`: real Supabase profile data/actions.
- `/projects`: real project memberships and statuses.
- `/projects/new`: real Supabase draft creation and team invitations.
- `/projects/[id]`: real project detail, review history and status history.
- `/explore`: live published/featured Supabase project query.
- `/notifications`: real notification records.
- `/teams`, `/invites/[token]`: team and invitation flows.
- `/board`, `/events`, `/help`, `/mentors`, `/network`, `/portfolio`: placeholders not connected to business workflows.

## Admin

- `/`: protected admin console.
- `/login`, `/forbidden`: authentication boundaries.
- `/approvals`: permission-gated review queue.
- `/approvals/[id]`: project detail, review, revision, approval/rejection and publish actions.
- `/students`, `/projects`, `/departments`, `/certificates`, `/email`, `/events`, `/tickets`, `/reports`, `/logs`, `/settings`: dedicated application routes; server permission checks and database/service integration vary by feature.

## Public web

Vite routes are managed by application state in `apps/web/src/App.tsx`.

- Public landing and approved project directory use approved project loading.
- Private drafts and rejected projects are excluded by the public service query.
- Authenticated state uses the browser Supabase session.
- Prototype comment and follower data remain local; these must not be represented as production Supabase records.

## Resolved routing issues

- Student deep-link role redirect now recognizes real `admin` and staff roles.
- The public project loader export now matches the app import.
- Public and authenticated project pages reject missing/unsupported records instead of rendering arbitrary mock records.
