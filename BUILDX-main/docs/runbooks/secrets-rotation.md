# Runbook: rotating secrets

| Secret                    | Where                                  | How                                                                                                                         |
| ------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_SECRET_KEY`     | Vercel (portal, admin, web), jobs host | Supabase → API keys → create new secret key → deploy everywhere → revoke old                                                |
| `RESEND_API_KEY`          | admin, jobs                            | Create new key → deploy → delete old                                                                                        |
| `RESEND_WEBHOOK_SECRET`   | admin                                  | Rotate in Resend → update Vercel → redeploy                                                                                 |
| `INBOUND_EMAIL_SECRET`    | admin + worker                         | Set new value in Vercel, redeploy admin, then `wrangler secret put` (a few seconds of 401s → fallback forward catches mail) |
| `UNSUBSCRIBE_SECRET`      | web, jobs                              | Rotating invalidates existing unsubscribe links — only on compromise                                                        |
| `CERTIFICATE_HMAC_SECRET` | jobs                                   | **Do not rotate casually** — existing hashes can no longer be recomputed. Keep the old value archived.                      |
| `REVALIDATE_SECRET`       | web + admin                            | Update both, redeploy web first                                                                                             |
| R2 keys                   | portal, admin, jobs                    | Cloudflare → R2 → API tokens → create, deploy, revoke                                                                       |

After any rotation: check Admin → Jobs & health and send a test email.
