import { buildCsp, createNonce } from "@buildx/auth/csp";
import { updateSession } from "@buildx/auth/proxy";
import { type NextRequest, NextResponse } from "next/server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { updateSupabaseSession } from "@/lib/supabase/middleware";
import { env } from "./env";

export async function proxy(request: NextRequest) {
  // Webhooks (signatures) and cron (bearer secret) authenticate themselves, not with cookies.
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/webhooks/") || pathname.startsWith("/api/cron/")) {
    return NextResponse.next();
  }

  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  });

  // When Supabase public env vars are absent locally, skip auth middleware so diagnostic UI / 503 JSON renders cleanly.
  if (!hasSupabasePublicEnv()) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
  }

  // API routes handle their own JSON 401/403 authorization via api-guard; refresh Supabase SSR cookies only.
  if (pathname.startsWith("/api/")) {
    const response = await updateSupabaseSession(request);
    response.headers.set("x-nonce", nonce);
    response.headers.set("Content-Security-Policy", csp);
    return response;
  }

  return updateSession(request, {
    publicPaths: ["/login", "/forbidden", "/verify", "/activate", "/project-requests/respond"],
    loginPath: "/login",
    requireAdmin: false,
    studentUrl: process.env.NEXT_PUBLIC_APP_URL,
    afterLoginPath: "/",
    requestHeaders: { "x-nonce": nonce, "Content-Security-Policy": csp },
    responseHeaders: { "Content-Security-Policy": csp },
  });
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
