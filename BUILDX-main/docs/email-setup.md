# Email setup for buildxsvce.me

Two independent paths (ADR 0003):

- **Outbound** — Resend, sending from the subdomain **`mail.buildxsvce.me`** (e.g. `team@mail.buildxsvce.me`), with `Reply-To` on the root domain (`team@buildxsvce.me`).
- **Inbound** — Cloudflare Email Routing on the root **`buildxsvce.me`** → `services/email-inbound-worker` → admin shared inbox.

Keeping them on different hostnames means Resend's SPF/DKIM/bounce MX never collide with the
inbound MX, and a sending-reputation problem can't affect receiving.

> Prerequisite: the domain's nameservers must be Cloudflare (Email Routing requires it).

## 1. DNS records

Copy exact values from the dashboards — the ones below show the shape. In Cloudflare set every
record here to **DNS only** (grey cloud).

### Inbound — Cloudflare Email Routing (root domain)

Cloudflare → _Email_ → _Email Routing_ → _Enable_. It creates these for you:

| Type | Name            | Value                                        | Priority   |
| ---- | --------------- | -------------------------------------------- | ---------- |
| MX   | `buildxsvce.me` | `route1.mx.cloudflare.net`                   | (as shown) |
| MX   | `buildxsvce.me` | `route2.mx.cloudflare.net`                   | (as shown) |
| MX   | `buildxsvce.me` | `route3.mx.cloudflare.net`                   | (as shown) |
| TXT  | `buildxsvce.me` | `v=spf1 include:_spf.mx.cloudflare.net ~all` |            |

### Outbound — Resend (`mail.buildxsvce.me`)

Resend → _Domains_ → _Add domain_ → `mail.buildxsvce.me`, pick a region (e.g. `ap-northeast-1`). Add:

| Type | Name                                   | Value                                  | Priority |
| ---- | -------------------------------------- | -------------------------------------- | -------- |
| MX   | `send.mail.buildxsvce.me`              | `feedback-smtp.<region>.amazonses.com` | 10       |
| TXT  | `send.mail.buildxsvce.me`              | `v=spf1 include:amazonses.com ~all`    |          |
| TXT  | `resend._domainkey.mail.buildxsvce.me` | `p=MIGfMA0GCSq…` (from Resend)         |          |

Click **Verify**. Then create an API key (sending access, this domain only) → `RESEND_API_KEY`.

### DMARC (organisational domain)

| Type | Name                   | Value                                                                        |
| ---- | ---------------------- | ---------------------------------------------------------------------------- |
| TXT  | `_dmarc.buildxsvce.me` | `v=DMARC1; p=none; rua=mailto:dmarc@buildxsvce.me; adkim=r; aspf=r; pct=100` |

Relaxed alignment lets `mail.buildxsvce.me` DKIM align with `buildxsvce.me`. After 2–4 weeks of clean
reports, move to `p=quarantine`, then `p=reject`. Route `dmarc@` to the inbox (step 2) or a report tool.

### Web + CDN (for completeness)

| Type               | Name                  | Value                                                     |
| ------------------ | --------------------- | --------------------------------------------------------- |
| A                  | `buildxsvce.me`       | Vercel apex IP shown in the Vercel dashboard              |
| CNAME              | `www`, `app`, `admin` | `cname.vercel-dns.com`                                    |
| (R2 custom domain) | `cdn`                 | Added from R2 → bucket `buildx-public` → _Custom domains_ |

## 2. Route addresses to the worker

1. Deploy the worker: `pnpm --filter @buildx/email-inbound-worker deploy` (or the `deploy-email-worker` workflow).
2. Set its secret: `wrangler secret put INBOUND_EMAIL_SECRET` (same value as admin's `INBOUND_EMAIL_SECRET`).
3. Email Routing → _Routing rules_:
   - Custom addresses `team@`, `support@`, `partners@`, `gdg@`, `certificates@`, `dmarc@` → **Send to a Worker** → `buildx-email-inbound`.
   - Catch-all → _Send to a Worker_ (or _Drop_ if you prefer to reject unknown addresses).
4. Add a **verified destination address** for the fallback mailbox and set `FALLBACK_FORWARD` in `wrangler.toml`.

## 3. Resend webhooks

Resend → _Webhooks_ → add `https://admin.buildxsvce.me/api/webhooks/resend` with events
`email.sent, email.delivered, email.bounced, email.complained, email.opened, email.clicked, email.failed`.
Copy the signing secret → `RESEND_WEBHOOK_SECRET`. Bounces and complaints automatically add the
address to `email_suppressions`.

## 4. Sender identities

Seeded in `supabase/migrations/20261201000009_reference_data.sql`:

| Identity     | From                              | Reply-To                | Used for                                |
| ------------ | --------------------------------- | ----------------------- | --------------------------------------- |
| team         | `team@mail.buildxsvce.me`         | `team@buildxsvce.me`    | Inbox replies, announcements            |
| support      | `support@mail.buildxsvce.me`      | `support@buildxsvce.me` | Tickets                                 |
| certificates | `certificates@mail.buildxsvce.me` | `team@buildxsvce.me`    | Certificate emails                      |
| gdg          | `gdg@mail.buildxsvce.me`          | `gdg@buildxsvce.me`     | Club events                             |
| noreply      | `noreply@mail.buildxsvce.me`      | —                       | Transactional (status changes, digests) |

Supabase Auth emails (OTP): Supabase → _Auth_ → _SMTP_ → host `smtp.resend.com`, port 465, user
`resend`, password = a Resend API key, sender `noreply@mail.buildxsvce.me`.

## 5. Verify end to end

```bash
dig +short MX buildxsvce.me              # Cloudflare route1/2/3
dig +short TXT resend._domainkey.mail.buildxsvce.me
dig +short TXT _dmarc.buildxsvce.me
```

- Send a mail from a personal account to `team@buildxsvce.me` → it appears in admin → Inbox within seconds.
- Reply from the inbox → arrives threaded in the personal mailbox; headers show `dkim=pass`, `spf=pass`, `dmarc=pass`.
- Use https://www.mail-tester.com for a deliverability score (aim ≥ 9/10).

## Local development

Without `RESEND_API_KEY`, `ConsoleProvider` prints emails to the jobs worker log. Supabase's local
Inbucket (http://127.0.0.1:54324) catches auth OTP emails. Preview templates with `pnpm email:dev` (port 3005).
