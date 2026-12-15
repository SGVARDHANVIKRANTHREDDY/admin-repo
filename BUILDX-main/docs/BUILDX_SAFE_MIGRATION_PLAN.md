# BuildX Safe Migration and Reset Plan

## No destructive action is authorized

No Supabase reset, table drop, Auth-user deletion, Storage-bucket deletion or production data deletion should be executed by this repository work.

## Before applying migrations

1. Take a full Supabase project backup or database backup.
2. Export the existing Auth user list and metadata without exposing it in repository files.
3. Export existing public, private and Storage schemas.
4. Record existing migration/version state.
5. Apply migrations to a throwaway local environment or staging project first.
6. Run migration tests and RLS tests.
7. Obtain explicit production approval.

## Recommended migration order

Existing migrations should remain authoritative and chronological:

1. Extensions and enums.
2. Academic identity, profiles, roles and Auth hooks.
3. Teams and projects.
4. Network, events and content.
5. Email and notifications.
6. CRM and operations.
7. RLS policies.
8. Queues and cron.
9. Reference data.
10. Exact SVCE domain enforcement.
11. Scoped admin dashboard policies.
12. Profile/workflow extensions.
13. Workflow RPCs.
14. Auth role reliability repair.

## Before reset

No reset is considered necessary at this stage. The live project returned `projects` anonymously but did not expose many repository tables through REST. This is consistent with migration drift or migration-not-applied, but a full reset would require confirmed live schema inspection and explicit approval.

If a reset is later approved, the procedure must be:

1. Export all existing database data.
2. Export Storage objects and Auth metadata.
3. Generate a reproducible replacement migration.
4. Restore to staging.
5. Verify RLS and workflows.
6. Use a maintenance window for production.
7. Restore only explicitly approved records.
8. Re-provision superadmin accounts explicitly.

## Rollback

Migrations 13-15 are additive. Rollback for migration 15 should restore the previous trigger/function definitions from migration 14 or migration 12, but it must not delete Auth users or existing profiles.
