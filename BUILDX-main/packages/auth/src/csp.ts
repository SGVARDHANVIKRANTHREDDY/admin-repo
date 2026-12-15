/**
 * Per-request nonce-based Content-Security-Policy for the authenticated apps (portal, admin).
 * The public site is statically cached, so it uses a static CSP instead (docs/adr/0006-security-headers.md).
 */
export function buildCsp(opts: {
  nonce: string;
  supabaseUrl: string;
  extraConnect?: string[];
  extraFrame?: string[];
  extraImg?: string[];
}) {
  const isDev = process.env.NODE_ENV !== "production";
  const supabase = new URL(opts.supabaseUrl);
  const wss = `${supabase.protocol === "https:" ? "wss" : "ws"}://${supabase.host}`;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${opts.nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "blob:",
      "data:",
      "https://cdn.buildxsvce.me",
      supabase.origin,
      ...(opts.extraImg ?? []),
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      supabase.origin,
      wss,
      "https://*.r2.cloudflarestorage.com",
      ...(opts.extraConnect ?? []),
    ],
    "frame-src": ["'self'", "https://challenges.cloudflare.com", ...(opts.extraFrame ?? [])],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
  };
  const policy = Object.entries(directives)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");
  return isDev ? policy : `${policy}; upgrade-insecure-requests`;
}

export function createNonce() {
  return btoa(crypto.randomUUID());
}

/** Static security headers shared by all apps (next.config.ts `headers()`). */
export const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), interest-cohort=()",
  },
];
