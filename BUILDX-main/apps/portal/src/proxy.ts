import { buildCsp, createNonce } from "@buildx/auth/csp";
import { updateSession } from "@buildx/auth/proxy";
import type { NextRequest } from "next/server";
import { env } from "./env";

export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    extraConnect: ["https://eu.i.posthog.com"],
  });
  return updateSession(request, {
    publicPaths: [
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/auth",
      "/forbidden",
    ],
    loginPath: "/login",
    studentOnly: true,
    adminUrl: process.env.NEXT_PUBLIC_ADMIN_URL,
    afterLoginPath: "/",
    requestHeaders: { "x-nonce": nonce, "Content-Security-Policy": csp },
    responseHeaders: { "Content-Security-Policy": csp },
  });
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
