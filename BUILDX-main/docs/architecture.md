# Architecture

BuildX is SVCE's student product showcase: students build and submit projects, staff review them
against a rubric, and approved work is published on a fast public site. One Supabase database, three
Next.js 16 apps on three subdomains, and two background services.

## System diagram

```mermaid
flowchart LR
  subgraph Users
    V[Visitors / recruiters]
    S[Students @svce.edu.in]
    T[Staff: reviewers, HoDs, admins]
    X[External senders]
  end

  subgraph Vercel
    WEB["apps/web<br/>buildxsvce.me<br/>Cache Components, static CSP"]
    PORTAL["apps/portal<br/>app.buildxsvce.me<br/>nonce CSP"]
    ADMIN["apps/admin<br/>admin.buildxsvce.me<br/>nonce CSP, staff only"]
  end

  subgraph Supabase
    AUTH["Auth<br/>OTP + Google hd<br/>Before-User-Created + Custom-Access-Token hooks"]
    DB[("Postgres<br/>RLS on every table<br/>authz.* helpers")]
    Q[["pgmq queues<br/>certificates, broadcasts"]]
    OUT[["outbox table<br/>email, webhook"]]
    CRON["pg_cron<br/>SLA, digests, retention, reclaim"]
    RT["Realtime<br/>notifications, inbox, reviews"]
  end

  subgraph Cloudflare
    ER["Email Routing<br/>MX for buildxsvce.me"]
    EW["services/email-inbound-worker"]
    R2[("R2<br/>buildx-public → cdn.buildxsvce.me<br/>buildx-private")]
    TS[Turnstile]
  end

  JOBS["services/jobs handlers<br/>run in admin /api/cron/jobs<br/>(pg_cron → pg_net, every minute)"]
  RESEND["Resend<br/>sends from mail.buildxsvce.me"]

  V --> WEB
  S --> PORTAL
  T --> ADMIN
  WEB -- publishable key, anon RLS --> DB
  PORTAL -- user JWT, RLS --> DB
  ADMIN -- user JWT, RLS + service role after authz --> DB
  PORTAL --> AUTH
  ADMIN -. signs in via portal, shared .buildxsvce.me cookie .-> PORTAL
  WEB --> TS
  PORTAL -- presigned PUT --> R2
  RT --> PORTAL
  RT --> ADMIN
  DB --> OUT
  ADMIN --> Q
  CRON --> OUT
  CRON -- HTTP when work is queued --> JOBS
  JOBS -- claim_outbox / complete_outbox --> OUT
  JOBS -- queue_read / archive --> Q
  JOBS -- PDFs --> R2
  JOBS --> RESEND
  RESEND -- svix webhooks --> ADMIN
  X --> ER --> EW
  EW -- raw .eml + attachments --> R2
  EW -- HMAC-signed JSON --> ADMIN
  ADMIN -- revalidateTag --> WEB
```

## Apps

| App           | Domain                | Who                            | Rendering                                                                         | Auth                                                                       |
| ------------- | --------------------- | ------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `apps/web`    | `buildxsvce.me`       | Public                         | `cacheComponents` + `'use cache'` / `cacheTag`; on-demand revalidation from admin | None (publishable key, anon RLS)                                           |
| `apps/portal` | `app.buildxsvce.me`   | Students (+ staff as students) | Dynamic, per-user                                                                 | Email OTP / Google (`hd=svce.edu.in`), `proxy.ts` refresh                   |
| `apps/admin`  | `admin.buildxsvce.me` | Staff roles only               | Dynamic, per-user                                                                 | Signs in through the portal; `requireStaff` + per-page `requirePermission` |

## Packages

| Package         | Responsibility                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `config`        | tsconfig, ESLint (incl. import boundaries), PostCSS                                                                        |
| `ui`            | Design tokens (Tailwind v4 CSS-first), shadcn-style primitives on `radix-ui`, blocks (AppShell, DataTable, CommandMenu, …) |
| `utils`         | Result/AppError, formatting, slug/email helpers, table params, rate limiting                                               |
| `validators`    | zod schemas, enums, permissions matrix — shared by client, server and SQL seeds                                            |
| `db`            | Supabase clients (browser, server, admin, public), types, query helpers                                                    |
| `auth`          | `getAccess`, `can`, page guards, `next-safe-action` clients, `proxy` session refresh, CSP                                  |
| `email`         | Provider interface (Resend / Cloudflare inbound / console), React Email templates, outbox dispatch, unsubscribe            |
| `storage`       | R2 via S3 SDK, presigned uploads with signed type + size, upload rules                                                     |
| `notifications` | Event catalog, `notify()`, realtime bell                                                                                   |
| `certificates`  | Codes, tamper-evident HMAC, QR, PDF rendering, LinkedIn deep link                                                          |
| `analytics`     | Consent-aware PostHog wrapper and typed events                                                                             |

Dependency direction: `apps → packages`; packages never import apps; `ui` never imports `db`/`auth`
(enforced by ESLint `boundaryRules`).

## Security model (defence in depth)

1. **Identity** — Only `@svce.edu.in` (table `allowed_email_domains`) or invited external emails can sign up: enforced by the _Before User Created_ hook in Postgres, not just the UI.
2. **Claims** — _Custom Access Token_ hook adds `app_roles` and `is_staff` to the JWT (used by `proxy.ts` for fast redirects only).
3. **Authorization** — Every page/action re-checks with `get_my_access()` (role → permissions, department-scoped for HoD/mentor). UI hiding is cosmetic.
4. **RLS** — Enabled on every table; policies call `authz.has_permission(perm, department_id)`. pgTAP tests in `supabase/tests`.
5. **State machine** — `projects.status` can only change through `transition_project_status()`; a trigger rejects direct updates. History is written atomically.
6. **Service role** — Only used server-side _after_ an explicit permission check (outbox, queues, taxonomy upserts, webhooks) and always audited.
7. **Audit** — `audit_logs` is append-only (no update/delete for anyone).
8. **Headers** — HSTS, frame-deny, nosniff, Permissions-Policy everywhere; nonce CSP on portal/admin, static CSP on web (ADR 0006).
9. **Untrusted email** — inbound HTML is sanitised and rendered in a sandboxed `srcdoc` iframe; webhooks are HMAC/Svix verified.

## Reliability patterns

- **Transactional outbox** — DB triggers and actions write `outbox` rows in the same transaction as the change. `services/jobs` claims rows with `FOR UPDATE SKIP LOCKED`, sends via Resend with an idempotency key, and backs off exponentially (30s → 6h) before dead-lettering. `pg_cron` reclaims stuck rows every 5 minutes.
- **Queues** — bulk work (certificates, broadcasts) goes through pgmq with visibility timeouts; consumers are idempotent.
- **Inbound email never lost** — raw `.eml` lands in R2 before the webhook is called; on failure the worker forwards to a fallback mailbox.

## Request lifecycle: submitting a project

1. Portal form → `createProjectAction` (`authActionClient`, zod) → inserts draft + members under RLS → `audit()`.
2. "Submit for review" → `transition_project_status(id, 'submitted')` → trigger writes history + `enqueue_notification` → notification row + outbox email.
3. Reviewer in admin → `startReviewAction` → `under_review`; `submitReviewAction` scores the rubric → `approved` / `revision_required` / `rejected`.
4. `publishProjectAction` → `published` → `revalidateSite(["projects", "project:<slug>"])` → public page regenerates.
