/**
 * Only allow same-origin relative redirects, plus the admin console origin
 * (admin.buildxsvce.me signs in through the portal; the session cookie is shared on .buildxsvce.me).
 * Prevents open redirects via ?next=.
 */
export function safeNext(next: string | null | undefined, fallback = "/", allowAdmin = false) {
  if (!next) return fallback;
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
    try {
      const url = new URL(next, "https://app.buildxsvce.me");
      if (!["/login", "/signup"].includes(url.pathname) && !url.pathname.startsWith("/auth/")) {
        return url.pathname + url.search + url.hash;
      }
    } catch {
      return fallback;
    }
  }
  const admin = allowAdmin ? process.env.NEXT_PUBLIC_ADMIN_URL : undefined;
  if (admin) {
    try {
      const target = new URL(next);
      if (target.origin === new URL(admin).origin) return target.toString();
    } catch {
      /* not a URL */
    }
  }
  return fallback;
}
