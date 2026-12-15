# BuildX Production Migration Execution Plan

## Status: NOT APPROVED / NOT EXECUTED

Production is the source of truth. This is a review plan only. No migration, migration repair, reset, schema write, or data mutation has been performed.

## Evidence and risk

- Supabase project `gvvncczdkfafqdzfbnfn` is populated.
- `supabase_migrations` and its `schema_migrations` table do not exist.
- The CLI lists repository versions `20261201000001` through `20261212000016` as local-only.
- Existing local migrations target a different schema. Same-name tables such as `profiles`, `projects`, `project_members`, and `education_details` have incompatible columns/constraints.
- Migrations 13–16 are not safe to apply. Migration 14 has invalid PL/pgSQL endings and its RPC signatures differ from production.
- The live schema has no custom `public` enums; role/status values are text with checks.

## Required preconditions before any production change

1. Owner reviews and explicitly approves a specific migration file and its execution window.
2. Create and verify a restorable Supabase backup; retain a schema-only dump and a protected data backup outside the repository.
3. Establish an isolated staging project that reflects the current production schema, not the repository baseline.
4. Rehearse the proposed forward migration on a fresh staging clone; verify row counts and existing constraints before/after.
5. Run typed query, RLS policy, Auth trigger, RPC, and relevant workflow tests on staging.
6. Document rollback as a tested forward corrective migration or restore procedure. Do not assume destructive down-migrations are safe.
7. Check the remote migration ledger again immediately before execution; do not infer applied state from local files.

## Safe baseline strategy (proposal only)

1. Treat the live schema as an externally provisioned baseline.
2. Do not replay migrations 1–16 and do not mark them applied with `migration repair`.
3. Preserve the existing blank/absent ledger until the owner selects a documented baseline strategy.
4. Generate a read-only schema snapshot from production and store only sanitized schema DDL, not data or credentials.
5. If a ledger is later needed, establish a baseline only through an explicitly reviewed operational process that does not falsely claim historical migrations ran.
6. Put genuine schema additions in new, forward-only migrations based on verified live structures.

## Potential schema extensions (not authored or applied)

The audit found no `notification_preferences`, `student_registry`-owned profile links to users in existing data, public profile view, dashboard aggregate RPC, or Storage bucket/policies. Several local-only workflows also lack live tables. Do not create any of these until product behavior, data visibility, and ownership rules are specified and the owner approves a migration design.

## Execution checklist after approval

- Confirm target ref and backup timestamp.
- Confirm production schema fingerprint matches the reviewed baseline.
- Apply only the specifically approved migration using the approved release process.
- Inspect resulting columns, constraints, indexes, functions, triggers, policies, and grants read-only.
- Run the approved smoke tests with isolated student/admin accounts.
- Record exact commands, results, errors, and any corrective migration.
- Stop on any unexpected schema difference; do not force, repair, or continue.

## Current execution state

| Operation                              | State                                       |
| -------------------------------------- | ------------------------------------------- |
| Read-only catalog inspection           | Complete                                    |
| Local vs production schema comparison  | Complete to the documented object inventory |
| Backup/restore rehearsal               | Not performed                               |
| Migration baseline decision            | Pending owner review                        |
| New production migrations              | None                                        |
| `db push` / `migration repair` / reset | Not run                                     |
| Production writes                      | None                                        |
