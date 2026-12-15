import { authCookieDomain, supabasePublishableKey, supabaseUrl } from "@buildx/db/config";
import { isDevAuthBypass } from "@buildx/db/dev-bypass";
import type { Database } from "@buildx/db/types";
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

export type ProxyOptions = {
  /** Path prefixes reachable without a session. */
  publicPaths: string[];
  loginPath?: string;
  /** Only users whose JWT has is_staff=true (admin console). Server layouts re-check. */
  requireStaff?: boolean;
  /** Only super_admin/admin may enter the admin console. */
  requireAdmin?: boolean;
  /** Redirect staff/admin users away from the student-only app. */
  studentOnly?: boolean;
  /** Cross-app admin URL used by studentOnly redirects. */
  adminUrl?: string;
  /** Cross-app student portal URL used when a student reaches an admin login. */
  studentUrl?: string;
  /** Where to send signed-in users that hit the login page. */
  afterLoginPath?: string;
  /** Extra request headers forwarded to the app (e.g. x-nonce + CSP for nonce-based CSP). */
  requestHeaders?: Record<string, string>;
  /** Extra response headers (e.g. Content-Security-Policy). */
  responseHeaders?: Record<string, string>;
};

function isPublic(pathname: string, publicPaths: string[]) {
  return publicPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Used by every app's `src/proxy.ts`: refreshes the Supabase session cookie and
 * redirects signed-out / unauthorized users. Uses getClaims() (verified JWT), never the raw cookie.
 */
export async function updateSession(request: unknown, opts: ProxyOptions) {
  const req = request as NextRequest;
  const next = () => {
    const headers = new Headers(req.headers);
    for (const [k, v] of Object.entries(opts.requestHeaders ?? {})) headers.set(k, v);
    const res = NextResponse.next({ request: { headers } });
    for (const [k, v] of Object.entries(opts.responseHeaders ?? {})) res.headers.set(k, v);
    return res;
  };
  let response = next();
  const loginPath = opts.loginPath ?? "/login";
  const { pathname, search } = req.nextUrl;
  const publicRequest = isPublic(pathname, opts.publicPaths);

  // DEV_AUTH_BYPASS (local only): everyone is a signed-in super admin; skip the login screen.
  if (isDevAuthBypass()) {
    if (publicRequest) return response;
    if (req.nextUrl.pathname === loginPath) {
      const url = req.nextUrl.clone();
      url.pathname = opts.afterLoginPath ?? "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return response;
  }

  const supabase = createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) req.cookies.set(name, value);
        response = next();
        for (const { name, value, options } of toSet) {
          response.cookies.set(name, value, {
            ...options,
            domain: authCookieDomain(),
            path: options.path ?? "/",
            sameSite: options.sameSite ?? "lax",
            secure: process.env.NODE_ENV === "production",
          });
        }
      },
    },
  });

  // Do not run code between createServerClient and getClaims (session refresh happens here).
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const claims = (data?.claims ?? null) as (Record<string, unknown> & { sub?: string }) | null;

  const redirectTo = (path: string, withNext = false) => {
    const url = req.nextUrl.clone();
    url.pathname = path;
    url.search = withNext ? `?next=${encodeURIComponent(pathname + search)}` : "";
    if (process.env.NODE_ENV !== "production") {
      console.warn("[buildx-auth] redirect", {
        from: pathname,
        to: url.pathname + url.search,
        reason: withNext ? "unauthenticated-protected-route" : "authorization-or-login-redirect",
      });
    }
    const res = NextResponse.redirect(url);
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return res;
  };

  if (!claims?.sub) {
    return isPublic(pathname, opts.publicPaths) ? response : redirectTo(loginPath, true);
  }

  const roleLookup = await supabase.from("user_roles").select("role").eq("user_id", claims.sub);
  const roleRows = roleLookup.error ? null : (roleLookup.data ?? []);
  const isAdminRole = roleRows?.some(
    (row) =>
      row.role === "super_admin" || row.role === "admin" || String(row.role) === "buildx_admin",
  );
  if (process.env.NODE_ENV !== "production") {
    console.warn("[buildx-auth]", {
      pathname,
      hasSession: Boolean(claims?.sub),
      claimsError: claimsError?.message ?? null,
      userId: claims?.sub ?? null,
      roleLookupError: roleLookup.error?.message ?? null,
      roles: (roleRows ?? []).map((row) => row.role),
    });
  }

  if (pathname === loginPath || pathname === "/signup") {
    if (isAdminRole) {
      const url = opts.adminUrl ? new URL("/", opts.adminUrl) : req.nextUrl.clone();
      if (!opts.adminUrl) url.pathname = "/";
      return NextResponse.redirect(url);
    }
    if (roleRows?.some((row) => row.role === "student")) {
      const rawNext = req.nextUrl.searchParams.get("next");
      let destination = "/";
      if (
        rawNext?.startsWith("/") &&
        !rawNext.startsWith("//") &&
        !rawNext.startsWith("/\\") &&
        !["/login", "/signup"].includes(rawNext.split(/[?#]/)[0] ?? "") &&
        !rawNext.startsWith("/auth/")
      ) {
        destination = rawNext;
      }
      const url = req.nextUrl.clone();
      url.pathname = destination;
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (opts.requireAdmin || opts.studentOnly) {
      if (opts.requireAdmin && roleRows?.some((row) => row.role === "student") && opts.studentUrl) {
        return NextResponse.redirect(new URL("/", opts.studentUrl));
      }
      return redirectTo("/forbidden");
    }
  }
  if (opts.requireStaff && !isPublic(pathname, opts.publicPaths) && pathname !== "/forbidden") {
    const { data: roleRows, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", claims.sub);
    const hasStaffRole = roleRows?.some((row) =>
      [
        "super_admin",
        "admin",
        "principal",
        "hod",
        "faculty_mentor",
        "reviewer",
        "club_lead",
        "buildx_admin",
      ].includes(String(row.role)),
    );
    if (error || !hasStaffRole) return redirectTo("/forbidden");
  }
  if (opts.requireAdmin && !isPublic(pathname, opts.publicPaths) && pathname !== "/forbidden") {
    const { data: roleRows, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", claims.sub);
    const hasAdminRole = roleRows?.some(
      (row) =>
        row.role === "super_admin" || row.role === "admin" || String(row.role) === "buildx_admin",
    );
    if (error || !hasAdminRole) return redirectTo("/forbidden");
  }
  if (opts.studentOnly && !isPublic(pathname, opts.publicPaths)) {
    const { data: roleRows, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", claims.sub);
    if (!error && roleRows?.length) {
      if (
        roleRows.some(
          (row) =>
            row.role === "super_admin" ||
            row.role === "admin" ||
            String(row.role) === "buildx_admin",
        )
      ) {
        const url = opts.adminUrl ? new URL("/", opts.adminUrl) : req.nextUrl.clone();
        if (!opts.adminUrl) url.pathname = "/";
        return NextResponse.redirect(url);
      }
      if (
        roleRows.some((row) =>
          ["principal", "hod", "faculty_mentor", "reviewer", "club_lead"].includes(
            String(row.role),
          ),
        )
      )
        return redirectTo("/forbidden");
    }
  }
  return response;
}
