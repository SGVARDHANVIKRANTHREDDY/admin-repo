# BuildX Authentication Audit

## Student login

The portal supports OTP, password and Google sign-in actions. After authentication, the server verifies the confirmed SVCE email and database role before redirecting.

## Session persistence

Official `@supabase/ssr` cookies are shared through one server/client configuration. The custom `bx-auth` cookie implementation was removed. Proxy refreshes invalid or expired access tokens and returns cookies to the response.

## Redirect policy

- `/login` or `/signup` with an authenticated student: a validated student route or `/`.
- `/login` with an authenticated admin: `NEXT_PUBLIC_ADMIN_URL`.
- Protected student route without a session: `/login?next=<safe-route>`.
- Protected admin route without a session: `/login`.
- Student or visitor attempting admin access: `/forbidden`.
- External or protocol-relative `next` values: rejected.

## Live verification

Unauthenticated `/login?next=%2F` returned 200. Unauthenticated `/` returned 307 to `/login?next=%2F`. Focused safe redirect tests passed 9/9.

Live authenticated refresh and logout tests require real test accounts and Supabase credentials.
