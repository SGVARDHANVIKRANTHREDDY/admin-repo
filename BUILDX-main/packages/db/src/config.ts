function firstConfigured(...values: (string | undefined)[]) {
  return values.map((value) => value?.trim()).find((value) => Boolean(value));
}

/**
 * Supabase connection settings shared by every client factory.
 * Apps validate these env vars with t3-env; this module only reads them.
 */
export function supabaseUrl() {
  const url = firstConfigured(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_URL);
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  return url;
}

export function supabasePublishableKey() {
  const key = firstConfigured(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
  );
  if (!key) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set");
  return key;
}

/** Shared parent-domain cookie setting for production subdomains. */
export function authCookieDomain() {
  if (process.env.NODE_ENV !== "production") return undefined;
  return firstConfigured(process.env.NEXT_PUBLIC_COOKIE_DOMAIN);
}

export function authCookieOptions() {
  return {
    domain: authCookieDomain(),
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
}
