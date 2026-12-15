# ADR 0003 — Inbound email via Cloudflare Email Routing (Option B)

- Status: Accepted · 2026-12

## Context

The team needs real addresses (`team@`, `support@`, `partners@`, `gdg@ … @buildxsvce.me`) that land
in a shared inbox inside the admin console, with replies threaded from the same addresses.

## Options

- **A. Resend Inbound** — MX → Resend, `email.received` webhook, fetch content from Resend's API.
  Simple, but couples inbound to the sending vendor and to its retention.
- **B. Cloudflare Email Routing → Email Worker** — MX → Cloudflare (free), a Worker parses MIME,
  stores the raw message in our R2 bucket and POSTs a normalized, HMAC-signed payload to admin.
- C. Google Workspace + Gmail API — strong UX but licence cost per mailbox and OAuth complexity.

## Decision

**Option B** for `buildxsvce.me`. Sending stays on Resend from the subdomain `mail.buildxsvce.me`
so sending reputation and inbound MX never conflict. Both paths implement the same
`EmailProvider` interface (`packages/email`), so switching to A is a config change
(`INBOUND_EMAIL_PROVIDER=resend` + pointing MX at Resend).

## Consequences

- We own raw messages (R2, private bucket) — good for audit and re-import.
- Domain DNS must be on Cloudflare (Email Routing requirement).
- If the admin webhook is down, the worker forwards to a fallback mailbox (`FALLBACK_FORWARD`).
- Threading uses RFC 5322 headers: replies set `Message-ID` on `@buildxsvce.me`, `In-Reply-To`, `References`.
