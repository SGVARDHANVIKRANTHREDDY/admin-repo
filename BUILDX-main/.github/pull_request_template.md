## What & why

<!-- One or two sentences. Link the issue: Closes #123 -->

## Type

- [ ] Feature
- [ ] Fix
- [ ] Refactor / chore
- [ ] Migration (touches `supabase/migrations`)

## Checklist

- [ ] `pnpm lint && pnpm typecheck && pnpm test` pass locally
- [ ] Server actions: authenticate → authorize (`requirePermission` / `permissionActionClient`) → zod → `audit()`
- [ ] New tables have RLS enabled + policies + a pgTAP test
- [ ] No secrets, tokens or personal data in code, logs or screenshots
- [ ] Loading, empty and error states handled; keyboard + screen-reader checked
- [ ] Docs/ADR updated if behaviour or architecture changed

## Screenshots / recordings

<!-- UI changes: before/after, light + dark -->

## Migration notes

<!-- Backfills, ordering, rollback plan. Delete if not applicable. -->
