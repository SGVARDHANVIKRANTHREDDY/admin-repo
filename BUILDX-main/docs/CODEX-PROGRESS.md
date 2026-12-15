# Codex progress report

## Current phase: authentication and authorization

Implementation is paused at the user's request. The workspace already had extensive uncommitted changes before this phase; all were preserved. The requested `git status --short` showed changes across admin, portal, web, packages, Supabase, and untracked work. `git diff --stat` reported **303 tracked files changed, 12,027 insertions, and 16,654 deletions**; that total includes pre-existing work and is not attributable to this phase. Untracked files are not included in `git diff --stat`.

## Completed in this phase

- Added a shared exact `@svce.edu.in` check and tests in `packages/auth/src/email-policy.ts` and `email-policy.test.ts`.
- Updated shared server access checks to fail closed when Supabase user lookup or `get_my_access` fails, to require a confirmed email, and to reject student-role access unless the confirmed address uses the exact required domain.
- Updated portal signup/login validation, password-login validation, OAuth callback, and email confirmation to enforce the exact confirmed domain. OAuth `hd` remains only a UI/provider hint; the server checks the resulting Supabase user.
- Updated domain defaults and local Auth seed/test email fixtures.
- Added `supabase/migrations/20261210000011_svce_edu_student_domain.sql`. It narrows the active domain allowlist, updates the server Auth hook, checks direct Auth account creation, and prevents invitation grants of privileged roles without `roles:write` (except trusted service-role provisioning).
- Added/updated pgTAP cases for exact-domain signup and preventing an admin without `roles:write` from inviting an administrator or granting `super_admin`.

## Incomplete

- **Admin auth is still legacy in the active root `apps/admin/app` tree.** The custom `buildx_session`, password handlers, and SQLite-backed APIs have not been migrated in this phase. The separate Supabase console under `apps/admin/src/app` is not yet a verified replacement.
- Web authentication is not implemented. Portal localStorage/demo persistence and admin SQLite persistence remain.
- Secure staff invitation UI/provisioning, full per-route permission checks, audit actor migration, and RLS coverage for all requested entities remain.
- The migration was not applied. No database was reset or modified. No data was imported or deleted.

## Focused checks

- `pnpm --filter @buildx/auth test`: passed, 6 tests.
- `pnpm --filter @buildx/auth typecheck`: passed.
- `pnpm --filter buildx-student-frontend typecheck`: passed.
- `pnpm --dir apps/portal exec vitest run`: passed, 3 tests.
- Prettier check for the modified TypeScript/JavaScript/JSON files passed. Prettier has no configured parser for the `.env.example` and SQL files; they were not rewritten.
- Supabase pgTAP tests were not run because they require a database containing the new migration. No migration or database command was run.

## Consistency issue found

The TypeScript domain check compares the complete domain after the last `@`. The migration's SQL hook and Auth trigger currently use `split_part(email, '@', 2)`, which could accept a malformed address such as `person@svce.edu.in@elsewhere` if it reaches those functions. Supabase email validation should reject malformed addresses, but the database check should still be made structurally exact before the migration is applied. This was recorded rather than changed after the stop request.

## Next steps after the user resumes

1. Correct and test the SQL email parsing, then run the focused pgTAP tests only against an explicitly selected local nonproduction database after confirming it already has the migration history needed; do not reset it.
2. Implement Supabase Auth for the active admin root app, remove its custom session boundary, and apply live database permission checks to every API route.
3. Add secure staff invitation/provisioning with `roles:write`, preserve actor identity in audit logs, and verify RLS role-escalation denial.
4. Migrate portal localStorage workflows and admin SQLite features in separately reviewed data phases. Keep SQLite and its records until a verified backup and classified migration exist.
