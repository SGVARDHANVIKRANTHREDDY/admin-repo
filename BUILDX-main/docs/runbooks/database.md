# Runbook: database operations

## Apply migrations

Merged migrations deploy via `.github/workflows/db-migrate.yml` (production environment approval).
Manual: `supabase link --project-ref <ref> && supabase db push`.

## Restore

Supabase → Database → Backups → Point-in-time recovery (Pro plan). Restore to a _new_ project first,
verify, then swap env vars. Re-run `supabase db push` for migrations newer than the restore point.

## A user can't sign up

- Domain not in `allowed_email_domains` (or inactive) → the Before-User-Created hook rejects it.
- External guest → create a row in `external_invites` (Admin → Departments → External invites).
- Hook not enabled in the hosted project → Supabase → Auth → Hooks (both hooks must be on).

## A role change didn't apply

Roles are read live by `get_my_access()` for authorization, but JWT claims (`is_staff`) refresh on the
next token refresh (≤ 1 hour) or sign-out/in.
