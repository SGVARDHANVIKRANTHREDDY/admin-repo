# Conventions

## Code

- TypeScript strict, `noUncheckedIndexedAccess`. No `any`; prefer `unknown` + zod.
- Import shared code via package entry points (`@buildx/ui/components/button`), never `../../packages/...`.
- Server-only modules import `server-only`. Never import `@buildx/db/admin` from client code.
- Next.js 16: `proxy.ts` (not middleware), `await params/searchParams/cookies()`, `PageProps<"/route">`.
- Public site: wrap data in `'use cache'` functions with `cacheLife` + `cacheTag`; anything reading request data goes inside `<Suspense>`; no `new Date()` outside cached functions.

## Server actions (the pipeline)

```ts
export const doThing = permissionActionClient("projects:review") // 1 authenticate + authorize
  .metadata({ actionName: "approvals.doThing" }) // 2 name for logs/audit
  .inputSchema(schemaFromValidators) // 3 validate
  .action(async ({ parsedInput, ctx: { access } }) => {
    assertCan(access, "projects:review", { departmentId }); // 4 scoped check once loaded
    /* 5 mutate via the user's client (RLS) or an RPC */
    await audit({ access, action: "project.thing", entityType: "project", entityId }); // 6 audit
    revalidatePath("/approvals"); // 7 revalidate
  });
```

Throw `AppError` for user-visible errors; anything else is logged and replaced with a generic message.

## Database

- Every table: `id uuid`, `created_at`, `updated_at` (trigger), RLS **enabled** with explicit policies.
- Permission checks in SQL use `authz.has_permission('<perm>', department_id)`.
- Status changes only via RPCs that encode the state machine.
- Service role only after an explicit permission check, and only for the minimal operation.
- Migrations are append-only; never edit a migration that has reached `main`.

## UI

- Use `@buildx/ui` primitives and blocks; tokens only (no raw hex). Every list has loading, empty and error states.
- Accessibility: labels on every input (`FormField`), visible focus, `aria-current` on nav, keyboard paths, 4.5:1 contrast.
- Copy: sentence case, plain language, no blame ("That code has expired" not "Invalid OTP").

## Git

- Branches: `<type>/<scope>-<short-desc>` (e.g. `feat/portal-teams-page`).
- Conventional Commits with scope from `commitlint.config.mjs`. Squash-merge.
- Placeholders say `TODO(<team>): …` so `grep -rn "TODO(" apps packages` lists open work by owner.
