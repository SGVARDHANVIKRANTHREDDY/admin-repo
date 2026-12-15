# ADR 0005 — Subdomains and shared session

- Status: Accepted · 2026-12

## Decision

| Host                  | Purpose                                       |
| --------------------- | --------------------------------------------- |
| `buildxsvce.me`       | Public site (+ `www` → apex redirect)         |
| `app.buildxsvce.me`   | Student portal — the **only** sign-in surface |
| `admin.buildxsvce.me` | Staff console                                 |
| `cdn.buildxsvce.me`   | R2 public bucket                              |
| `mail.buildxsvce.me`  | Resend sending domain (SPF/DKIM live here)    |
| `buildxsvce.me` MX    | Cloudflare Email Routing (inbound)            |

The Supabase auth cookie (`bx-auth`) is set with `Domain=.buildxsvce.me` (`NEXT_PUBLIC_COOKIE_DOMAIN`)
so a staff member signed in on `app.` is signed in on `admin.`. Admin's `/login` hands off to
`app./login?next=https://admin.buildxsvce.me/...`; the portal's `safeNext()` only allows relative
paths or the exact admin origin (open-redirect safe).

## Consequences

- One OTP/rate-limit/Turnstile surface to harden.
- The public site never reads the session cookie, so it stays fully cacheable.
- Cookie scope means any `*.buildxsvce.me` app can read the session: never host untrusted content on a subdomain.
