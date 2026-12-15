# ADR 0006 — Security headers and CSP strategy

- Status: Accepted · 2026-12

## Decision

- All apps: HSTS (preload), `X-Frame-Options: DENY`, `nosniff`, strict Referrer-Policy, Permissions-Policy.
- **Portal & admin**: per-request **nonce CSP** with `strict-dynamic`, built in `proxy.ts` via `buildCsp()`
  and forwarded to Next.js through the `x-nonce` request header (Next applies it to its scripts;
  `UIProviders` passes it to next-themes).
- **Public site**: **static CSP** in `next.config.ts`. A nonce would force every page to be dynamic and
  defeat Cache Components. It allows `'unsafe-inline'` scripts only because the site has no user
  sessions and renders no untrusted HTML; Turnstile and PostHog origins are allow-listed.

## Consequences

- Adding a third-party script requires editing `buildCsp()` or the web CSP (security CODEOWNERS review).
- Inbox email HTML is rendered in a `srcdoc` iframe that inherits the admin CSP, which also blocks remote tracking pixels.
