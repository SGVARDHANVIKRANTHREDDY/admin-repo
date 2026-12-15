# Deploying BuildX on free tiers

No Docker needed: Vercel builds the apps from GitHub, Supabase is hosted.

| Piece                                   | Service (free tier)                                                      | Notes                                     |
| --------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| web / portal / admin                    | Vercel Hobby × 3 projects                                                | Non-commercial use only                   |
| Postgres, Auth, Realtime, pg_cron, pgmq | Supabase Free                                                            | 500 MB; pauses after 7 days idle; no PITR |
| Background jobs                         | admin `/api/cron/jobs` on Vercel, triggered by Supabase pg_cron + pg_net | Runs only when work is queued             |
| DNS, inbound email, worker, Turnstile   | Cloudflare Free                                                          | Domain nameservers must be Cloudflare     |
| Media + PDFs                            | Cloudflare R2                                                            | 10 GB free (card required to enable)      |
| Sending email                           | Resend Free                                                              | 3,000/month, 100/day                      |

## 1. Supabase

Create `buildx-dev` and `buildx-prod` (region: Mumbai). From the repo root:

```powershell
npx supabase link --project-ref <dev-ref>
npx supabase db push --include-seed   # dev only: loads sample users/projects
npx supabase link --project-ref <prod-ref>
npx supabase db push                  # prod: schema + reference data, no sample data
```

In each project:

- **Authentication → Hooks**: enable _Before User Created_ → `public.hook_before_user_created` and
  _Customize Access Token_ → `public.custom_access_token_hook`.
- **Authentication → URL configuration**: Site URL `https://app.buildxsvce.me`; redirect URLs
  `https://app.buildxsvce.me/**`, `https://admin.buildxsvce.me/**`.
- **Authentication → SMTP**: Resend (see `docs/email-setup.md`).
- **SQL editor** — schedule background jobs (after the admin app is deployed):
  ```sql
  select vault.create_secret('https://admin.buildxsvce.me/api/cron/jobs', 'jobs_endpoint_url');
  select vault.create_secret('<CRON_SECRET from Vercel>', 'cron_secret');
  ```

## 2. Cloudflare, R2, Resend

Follow `docs/email-setup.md` (DNS, Email Routing, worker, Resend domain + webhook). Create R2 buckets
`buildx-public` (custom domain `cdn.buildxsvce.me`) and `buildx-private`, and an R2 API token.

## 3. Vercel

Import the GitHub repo three times:

| Project       | Root Directory | Domain                             |
| ------------- | -------------- | ---------------------------------- |
| buildx-web    | `apps/web`     | `buildxsvce.me` (+ `www` redirect) |
| buildx-portal | `apps/portal`  | `app.buildxsvce.me`                |
| buildx-admin  | `apps/admin`   | `admin.buildxsvce.me`              |

Framework preset Next.js; install command `pnpm install`; region `bom1`. Add the variables from
`.env.example` to each project (production URLs, prod Supabase keys, `NEXT_PUBLIC_COOKIE_DOMAIN=.buildxsvce.me`,
`ALLOW_DEV_PASSWORD_LOGIN=false`). Admin additionally needs `CRON_SECRET`, `CERTIFICATE_HMAC_SECRET`,
`INBOUND_EMAIL_SECRET`, `RESEND_*`. In Cloudflare DNS, Vercel records must be **DNS only**.

## 4. Smoke test

1. Open `buildxsvce.me`, sign up on `app.` with a college email, finish onboarding.
2. Grant yourself `super_admin` once (SQL editor):
   `insert into user_roles (user_id, role) select id, 'super_admin' from profiles where email = '<you>@svce.edu.in';`
3. Sign out/in, open `admin.`; submit a project from the portal and review it in admin.
4. Check `select * from job_runs order by started_at desc limit 5;` shows `cron:jobs` runs after emails are queued.
