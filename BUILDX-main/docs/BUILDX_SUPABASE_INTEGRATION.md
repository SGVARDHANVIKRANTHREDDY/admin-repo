# BuildX Supabase Integration

## Project

Supabase project reference: `gvvncczdkfafqdzfbnfn`.

## Browser and server clients

- Browser: `@supabase/ssr` browser client using the publishable key.
- Server: per-request `createServerClient` bound to Next request cookies.
- Proxy: refreshes and forwards official Supabase SSR cookies.
- Production cookie domain: `NEXT_PUBLIC_COOKIE_DOMAIN=.buildxsvce.me`.
- Local development: no parent-domain cookie is configured.

## Core tables

Identity and access: `profiles`, `student_registry`, `departments`, `education_details`, `user_roles`, `roles`, `permissions`, `role_permissions`.

Projects: `projects`, `project_members`, `project_media`, `project_tags`, `project_tech_stacks`, `project_status_history`, `project_reviews`, `review_scores`.

Additional-information: `project_review_events`, `project_change_requests`, `project_change_responses`.

Public content: `public_profiles`, `faqs`, `departments`, `tags`.

## Workflow RPCs

Existing:

- `get_my_access`
- `transition_project_status`
- `respond_team_invite`
- `verify_certificate`

Additive migrations add:

- `validate_buildx_signup`
- `verify_buildx_student`
- `submit_buildx_project`
- `review_buildx_project`
- `respond_to_project_change_request`
- `enforce_svce_email_domain`

Live migration and RPC validation are blocked until Docker Desktop/Supabase and production credentials are available.
