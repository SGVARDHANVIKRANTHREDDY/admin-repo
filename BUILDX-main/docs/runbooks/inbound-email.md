# Runbook: inbound email missing from the admin inbox

1. Cloudflare → Email Routing → _Activity log_: was the message received and delivered to the worker?
2. Worker logs: `wrangler tail buildx-email-inbound` — look for `inbound email failed; forwarding to fallback`.
3. Webhook returning 401 → `INBOUND_EMAIL_SECRET` differs between the worker and admin (rotate both, see secrets runbook), or the clocks differ by > 5 minutes.
4. Webhook 5xx → check admin logs on Vercel; the message was forwarded to `FALLBACK_FORWARD` and the raw `.eml` is in R2 under `inboundRaw/YYYY/MM/`.
5. Re-import a raw message: download it from R2 and send it to the worker again with `wrangler dev` + a local test, or replay the signed payload (TODO(platform): admin "re-import from R2" button).
