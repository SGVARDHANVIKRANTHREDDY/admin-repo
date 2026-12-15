/**
 * In-memory fixed-window limiter: defense-in-depth per server instance for webhooks/forms.
 * The primary limits live at the edge (Cloudflare WAF rate-limiting rules, see docs/runbooks/security.md)
 * and in Supabase Auth (supabase/config.toml [auth.rate_limit]).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }
  b.count += 1;
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count) };
}
