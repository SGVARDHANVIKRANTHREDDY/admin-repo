# ADR 0007 — Product analytics with PostHog (EU), consent-first

- Status: Accepted · 2026-12

## Decision

PostHog Cloud EU via `@buildx/analytics`. Disabled unless the user consents and Do-Not-Track is off;
no session recording; `identify()` uses the opaque user id only (never email/roll number). Typed
events live in `packages/analytics/src/events.ts`.

## Consequences

- Aligns with India's DPDP Act expectations (purpose limitation, consent, minimisation).
- Funnels (sign-up → onboarding → first submission → published) are measurable without PII.
