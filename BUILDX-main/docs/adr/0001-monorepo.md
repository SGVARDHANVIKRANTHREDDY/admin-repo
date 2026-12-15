# ADR 0001 — pnpm + Turborepo monorepo

- Status: Accepted · 2026-12
- Deciders: Platform team

## Context

Three web apps (public site, student portal, admin console) share a design system, auth, database
types, validation and email. Teams are student volunteers who rotate every year.

## Decision

One repository with pnpm workspaces (`apps/*`, `packages/*`, `services/*`) and Turborepo for task
orchestration and caching. Packages are consumed as TypeScript source (`transpilePackages`), not
pre-built, so there is no publish step. Import boundaries are enforced by ESLint.

## Consequences

- One PR can change schema, types, validators and UI together; CI checks everything at once.
- Shared code has a single owner (CODEOWNERS); app teams can't silently fork it.
- Builds must stay fast: Turbo remote cache on Vercel; packages avoid heavy build steps.
